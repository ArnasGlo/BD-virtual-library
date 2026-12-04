using System.Linq.Expressions;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Library.Api.Services;

public class LoanService(LibraryDbContext db, TimeProvider time, HoldRules holds, IOptions<LibraryOptions> options) : ILoanService
{
    private static readonly Expression<Func<Loan, LoanDto>> _toDto = l => new LoanDto(
        l.Id, l.Copy.BookId, l.Copy.Book.Title, l.Copy.Book.CoverUrl, l.Copy.BranchId, l.Copy.Branch.NameLt, l.Copy.Branch.NameEn,
        l.BorrowedAt, l.DueAt, l.ExtensionCount, l.ReturnedAt, l.Status);

    private LibraryOptions Rules => options.Value;

    public async Task<Result<CopyScanDto>> ScanAsync(Guid userId, string code, CancellationToken ct)
    {
        var now = time.GetUtcNow();
        var normalized = CopyCode.Normalize(code);
        var scan = await db.Copies.AsNoTracking()
            .Where(c => c.Code == normalized)
            .Select(c => new
            {
                Copy = new CopyScanDto(c.BookId, c.Book.Title, c.Book.Author, c.Book.CoverUrl, c.BranchId, c.Branch.NameLt, c.Branch.NameEn, c.State, CopyAction.None),
                IsMyLoan = db.Loans.Any(l => l.CopyId == c.Id && l.UserId == userId && l.Status == LoanStatus.Active),
                IsReservedForMe = db.Reservations.Any(r => r.CopyId == c.Id && r.UserId == userId && r.Status == ReservationStatus.Active
                    && r.ExpiresAt > now),
            })
            .SingleOrDefaultAsync(ct);
        if (scan is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.CopyNotFound);
        }

        // Only what the copy's state allows; the hold rules (limit, overdue, one per title) answer on borrow.
        var action = scan.IsMyLoan ? CopyAction.Return
            : scan.Copy.State == CopyState.Available || scan.IsReservedForMe ? CopyAction.Borrow
            : CopyAction.None;
        return scan.Copy with { Action = action };
    }

    public async Task<Result<LoanDto>> BorrowAsync(Guid userId, string code, CancellationToken ct)
    {
        var now = time.GetUtcNow();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var normalized = CopyCode.Normalize(code);
        var copy = await db.Copies.SingleOrDefaultAsync(c => c.Code == normalized, ct);
        if (copy is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.CopyNotFound);
        }

        // Past its pickup deadline a reservation no longer holds the copy for its owner, even before the sweep job
        // (every 10 minutes) expires it and passes the copy to the next person in the queue.
        var reservation = await db.Reservations
            .SingleOrDefaultAsync(r => r.CopyId == copy.Id && r.Status == ReservationStatus.Active && r.ExpiresAt > now, ct);
        var canTake = copy.State == CopyState.Available
            || (copy.State == CopyState.Reserved && reservation?.UserId == userId);
        if (!canTake)
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.CopyNotAvailable);
        }

        // A reservation holds one specific copy. Taking another one off the shelf would leave the reserved one held
        // for nobody, so the reader is told to look for the reserved copy's code instead.
        if (reservation is null && await db.Reservations.AnyAsync(r => r.UserId == userId && r.Status == ReservationStatus.Active
                && r.ExpiresAt > now && r.Copy.BookId == copy.BookId && r.Copy.BranchId == copy.BranchId, ct))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.OtherCopyReserved);
        }

        // The person's own reservation becomes this loan, so it isn't counted as a second hold of the title.
        var holdError = await holds.LockUserAndCheckCanHoldAsync(userId, copy.BookId, now, except: reservation, forBorrow: true, ct);
        if (holdError is not null)
        {
            return holdError;
        }

        // They have the book now, so their place in a queue for it goes. Deleted after the lock above, inside the
        // transaction: if the loan isn't saved, the place comes back with the rollback.
        await db.QueueEntries.Where(q => q.UserId == userId && q.BookId == copy.BookId).ExecuteDeleteAsync(ct);

        reservation?.Status = ReservationStatus.PickedUp;
        copy.State = CopyState.Borrowed;
        var loan = new Loan { Copy = copy, UserId = userId, BorrowedAt = now, DueAt = now.AddDays(Rules.LoanDays) };
        db.Loans.Add(loan);
        try
        {
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }
        catch (DbUpdateException e) when (HoldRules.IsLostRace(e))
        {
            // Someone else took this copy between our read and our save: their xmin change or open loan won.
            return new ServiceError(ErrorKind.Conflict, MessageKeys.LoanCopyTaken);
        }

        return await GetLoanDtoAsync(loan.Id, ct);
    }

    public Task<Result<LoanDto>> ReturnAsync(Guid userId, string code, CancellationToken ct) =>
        ReturnAsync(userId, code, retried: false, ct);

    private async Task<Result<LoanDto>> ReturnAsync(Guid userId, string code, bool retried, CancellationToken ct)
    {
        var normalized = CopyCode.Normalize(code);
        var copy = await db.Copies.SingleOrDefaultAsync(c => c.Code == normalized, ct);
        if (copy is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.CopyNotFound);
        }

        var loan = await db.Loans.SingleOrDefaultAsync(l => l.CopyId == copy.Id && l.UserId == userId
            && (l.Status == LoanStatus.Active || l.Status == LoanStatus.ReturnPending), ct);
        if (loan is null)
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.NotYourLoan);
        }

        if (loan.Status == LoanStatus.ReturnPending)
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.AlreadyReturned);
        }

        // The book is on the return shelf now: the loan stops counting as a hold, but stays open until a librarian
        // confirms it, so the reader is still responsible for it.
        loan.Status = LoanStatus.ReturnPending;
        loan.ReturnedAt = time.GetUtcNow();
        copy.State = CopyState.ReturnPending;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (HoldRules.IsLostRace(e))
        {
            // Either a double click (the other request returned it first) or the overdue job changed the copy in
            // between. One retry on fresh data tells them apart: a double click then finds the loan returned.
            if (retried)
            {
                return new ServiceError(ErrorKind.Conflict, MessageKeys.AlreadyReturned);
            }

            db.ChangeTracker.Clear();
            return await ReturnAsync(userId, code, retried: true, ct);
        }

        return await GetLoanDtoAsync(loan.Id, ct);
    }

    // One set-based update, so a second run finds nothing left to change (NFR8). Only Borrowed copies: a returned,
    // lost or already overdue copy keeps its state.
    public async Task<int> MarkOverdueAsync(CancellationToken ct)
    {
        var now = time.GetUtcNow();
        return await db.Copies
            .Where(c => c.State == CopyState.Borrowed
                && db.Loans.Any(l => l.CopyId == c.Id && l.Status == LoanStatus.Active && l.DueAt < now))
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.State, CopyState.Overdue), ct);
    }

    // Two extends that overlap both read the same due date and write the same new one, so they count once. A second
    // request sent after the first finished is a second extension; the button disappears or is disabled meanwhile.
    public async Task<Result<MyLoanDto>> ExtendAsync(Guid userId, int loanId, CancellationToken ct)
    {
        var now = time.GetUtcNow();
        // Filtered by owner, so someone else's loan looks the same as one that doesn't exist.
        var loan = await db.Loans.Include(l => l.Copy).SingleOrDefaultAsync(l => l.Id == loanId && l.UserId == userId, ct);
        if (loan is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.LoanNotFound);
        }

        var queueWaiting = await db.QueueEntries.AnyAsync(q => q.BookId == loan.Copy.BookId && q.BranchId == loan.Copy.BranchId, ct);
        var refusal = ExtendRefusal(loan.Status, loan.DueAt, loan.ExtensionCount, queueWaiting, now);
        if (refusal is not null)
        {
            return new ServiceError(ErrorKind.Conflict, refusal);
        }

        loan.DueAt = loan.DueAt.AddDays(Rules.ExtensionDays);
        loan.ExtensionCount++;
        await db.SaveChangesAsync(ct);
        return (await GetMyLoanDtosAsync(db.Loans.Where(l => l.Id == loan.Id), now, ct)).Single();
    }

    public async Task<List<MyLoanDto>> GetMineAsync(Guid userId, CancellationToken ct)
    {
        // Loans still out first, the one due soonest (an overdue one) at the top; then returns waiting for a librarian,
        // which the reader is still responsible for. Confirmed loans are history and not listed.
        var mine = db.Loans
            .Where(l => l.UserId == userId && (l.Status == LoanStatus.Active || l.Status == LoanStatus.ReturnPending))
            .OrderBy(l => l.Status != LoanStatus.Active)
            .ThenBy(l => l.Status == LoanStatus.Active ? l.DueAt : l.ReturnedAt)
            .ThenBy(l => l.Id);
        return await GetMyLoanDtosAsync(mine, time.GetUtcNow(), ct);
    }

    public async Task<Result> ConfirmReturnAsync(Guid librarianId, string code, CancellationToken ct)
    {
        var now = time.GetUtcNow();
        var normalized = CopyCode.Normalize(code);
        var copy = await db.Copies.SingleOrDefaultAsync(c => c.Code == normalized, ct);
        if (copy is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.CopyNotFound);
        }

        var loan = await db.Loans.SingleOrDefaultAsync(l => l.CopyId == copy.Id && l.Status == LoanStatus.ReturnPending, ct);
        if (loan is null)
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.NotReturnPending);
        }

        loan.Status = LoanStatus.Closed;
        loan.ConfirmedAt = now;
        loan.ConfirmedById = librarianId;
        await holds.ReleaseCopyAsync(copy, now, ct);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (HoldRules.IsLostRace(e))
        {
            // Another librarian confirmed it (or marked it lost) first.
            return new ServiceError(ErrorKind.Conflict, MessageKeys.NotReturnPending);
        }

        return Result.Success;
    }

    public async Task<List<PendingReturnDto>> GetPendingAsync(CancellationToken ct)
    {
        var mismatchBy = MismatchCutoff();
        return await db.Loans.AsNoTracking()
            .Where(l => l.Status == LoanStatus.ReturnPending)
            .OrderBy(l => l.ReturnedAt).ThenBy(l => l.Id)
            .Select(l => new PendingReturnDto(
                l.Id, l.Copy.Code, l.Copy.BookId, l.Copy.Book.Title, l.User.DisplayName, l.Copy.Branch.NameLt, l.Copy.Branch.NameEn,
                l.ReturnedAt!.Value, l.ReturnedAt <= mismatchBy))
            .ToListAsync(ct);
    }

    // Active loans past their due date (by date, not the stored copy state), the most overdue first.
    public async Task<List<OverdueLoanDto>> GetOverdueAsync(CancellationToken ct)
    {
        var now = time.GetUtcNow();
        return await db.Loans.AsNoTracking()
            .Where(l => l.Status == LoanStatus.Active && l.DueAt < now)
            .OrderBy(l => l.DueAt).ThenBy(l => l.Id)
            .Select(l => new OverdueLoanDto(
                l.Id, l.Copy.Code, l.Copy.BookId, l.Copy.Book.Title, l.User.DisplayName, l.Copy.Branch.NameLt, l.Copy.Branch.NameEn, l.DueAt))
            .ToListAsync(ct);
    }

    // A mismatch (not found on the shelf days after its return scan) or an overdue loan never brought back.
    // Closing the loan as Lost frees the person's limit slot and lifts the overdue block; compensation happens
    // outside the app (VIKO rule 25.2).
    public async Task<Result> MarkLostAsync(int loanId, CancellationToken ct)
    {
        var loan = await db.Loans.Include(l => l.Copy).SingleOrDefaultAsync(l => l.Id == loanId, ct);
        if (loan is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.LoanNotFound);
        }

        var refusal = loan.Status switch
        {
            LoanStatus.ReturnPending when loan.ReturnedAt > MismatchCutoff() => MessageKeys.NotMismatch,
            LoanStatus.Active when loan.DueAt >= time.GetUtcNow() => MessageKeys.LoanNotOverdue,
            LoanStatus.ReturnPending or LoanStatus.Active => null,
            _ => MessageKeys.LoanNotActive,
        };
        if (refusal is not null)
        {
            return new ServiceError(ErrorKind.Conflict, refusal);
        }

        loan.Status = LoanStatus.Lost;
        loan.Copy.State = CopyState.Lost;
        // Copies never move between branches, so with no copy left there, nobody in its queue could ever be served.
        // Their places go, so they can hold the title at another branch (as JoinQueue refuses such a branch).
        var copy = loan.Copy;
        var copyLeft = await db.Copies.AnyAsync(c => c.BookId == copy.BookId && c.BranchId == copy.BranchId
            && c.Id != copy.Id && c.State != CopyState.Lost, ct);
        if (!copyLeft)
        {
            db.QueueEntries.RemoveRange(db.QueueEntries.Where(q => q.BookId == copy.BookId && q.BranchId == copy.BranchId));
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (HoldRules.IsLostRace(e))
        {
            // At the same moment another librarian confirmed it, or the reader scanned the return.
            return new ServiceError(ErrorKind.Conflict, MessageKeys.LoanNotActive);
        }

        return Result.Success;
    }

    private async Task<List<MyLoanDto>> GetMyLoanDtosAsync(IQueryable<Loan> loans, DateTimeOffset now, CancellationToken ct)
    {
        var rows = await loans.AsNoTracking()
            .Select(l => new
            {
                l.Id,
                l.Copy.BookId,
                l.Copy.Book.Title,
                l.Copy.Book.CoverUrl,
                l.Copy.BranchId,
                BranchNameLt = l.Copy.Branch.NameLt,
                BranchNameEn = l.Copy.Branch.NameEn,
                l.DueAt,
                l.Status,
                l.ExtensionCount,
                QueueWaiting = db.QueueEntries.Any(q => q.BookId == l.Copy.BookId && q.BranchId == l.Copy.BranchId),
            })
            .ToListAsync(ct);
        return
        [
            .. rows.Select(r => new MyLoanDto(
                r.Id, r.BookId, r.Title, r.CoverUrl, r.BranchId, r.BranchNameLt, r.BranchNameEn, r.DueAt, r.Status,
                IsOverdue: r.Status == LoanStatus.Active && r.DueAt < now,
                ExtensionsLeft: Math.Max(0, Rules.MaxExtensions - r.ExtensionCount),
                CanExtend: ExtendRefusal(r.Status, r.DueAt, r.ExtensionCount, r.QueueWaiting, now) is null)),
        ];
    }

    // Why a loan can't be extended now, or null if it can. One rule for the extend endpoint and the list's button.
    // Someone waiting for the title at that branch gets the copy back on time instead of after an extension.
    private string? ExtendRefusal(LoanStatus status, DateTimeOffset dueAt, int extensionCount, bool queueWaiting, DateTimeOffset now) =>
        status != LoanStatus.Active ? MessageKeys.LoanNotActive
        : dueAt < now ? MessageKeys.LoanOverdue
        : extensionCount >= Rules.MaxExtensions ? MessageKeys.ExtensionLimit
        : queueWaiting ? MessageKeys.QueueWaiting
        : null;

    // A return scanned at or before this moment and still unconfirmed is a mismatch.
    private DateTimeOffset MismatchCutoff() => time.GetUtcNow().AddDays(-Rules.MismatchDays);

    private Task<LoanDto> GetLoanDtoAsync(int loanId, CancellationToken ct) =>
        db.Loans.AsNoTracking().Where(l => l.Id == loanId).Select(_toDto).SingleAsync(ct);
}
