using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Library.Api.Services;

// Staff only (the controllers enforce the role). Copies never move between branches: a wrong one is deleted or
// marked Lost and a new one added.
public class CopyAdminService(LibraryDbContext db, HoldRules holds, TimeProvider time) : ICopyAdminService
{
    public async Task<Result<List<StaffCopyDto>>> AddAsync(int bookId, int branchId, int count, CancellationToken ct)
    {
        if (!await db.Books.AnyAsync(b => b.Id == bookId, ct))
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound);
        }

        var branch = await db.Branches.SingleOrDefaultAsync(b => b.Id == branchId, ct);
        if (branch is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BranchNotFound);
        }

        // People may be queuing here while every copy is out, so each new copy goes to the next one waiting first,
        // as a found copy does; only the rest go on the shelf.
        var now = time.GetUtcNow();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var copies = Enumerable.Range(0, count).Select(_ => new Copy { Code = CopyCode.NewCode(), BookId = bookId, BranchId = branchId }).ToList();
        db.Copies.AddRange(copies);
        foreach (var copy in copies)
        {
            await holds.ReleaseCopyAsync(copy, now, ct);
            // The next copy must not see the person this one went to.
            await db.SaveChangesAsync(ct);
        }

        await transaction.CommitAsync(ct);
        return copies.Select(c => new StaffCopyDto(c.Id, c.Code, branchId, branch.NameLt, branch.NameEn, c.State, CanDelete: c.State == CopyState.Available)).ToList();
    }

    // Only a mistake can be deleted: a copy nobody ever borrowed or reserved. One with history that leaves the
    // shelf is marked Lost instead.
    public async Task<Result> DeleteAsync(int copyId, CancellationToken ct)
    {
        var copy = await db.Copies.SingleOrDefaultAsync(c => c.Id == copyId, ct);
        if (copy is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.CopyNotFound);
        }

        if (await db.Loans.AnyAsync(l => l.CopyId == copyId, ct) || await db.Reservations.AnyAsync(r => r.CopyId == copyId, ct))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.CopyInUse);
        }

        db.Copies.Remove(copy);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e is DbUpdateConcurrencyException
            || e.InnerException is PostgresException { SqlState: PostgresErrorCodes.RestrictViolation })
        {
            // Borrowed or reserved after the check above.
            return new ServiceError(ErrorKind.Conflict, MessageKeys.CopyInUse);
        }

        return Result.Success;
    }

    // A Lost copy turned up: back on the shelf, or reserved for the first person waiting at its branch.
    // Its Lost loan stays as history.
    public async Task<Result> MarkFoundAsync(int copyId, CancellationToken ct)
    {
        var copy = await db.Copies.SingleOrDefaultAsync(c => c.Id == copyId, ct);
        if (copy is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.CopyNotFound);
        }

        if (copy.State != CopyState.Lost)
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.CopyNotLost);
        }

        await holds.ReleaseCopyAsync(copy, time.GetUtcNow(), ct);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (HoldRules.IsLostRace(e))
        {
            // Another librarian marked it found first (double click).
            return new ServiceError(ErrorKind.Conflict, MessageKeys.CopyNotLost);
        }

        return Result.Success;
    }
}
