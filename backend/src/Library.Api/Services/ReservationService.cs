using System.Linq.Expressions;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Library.Api.Services;

public class ReservationService(LibraryDbContext db, TimeProvider time, IOptions<LibraryOptions> options) : IReservationService
{
    private const int MaxReserveAttempts = 2;

    private static readonly Expression<Func<Reservation, ReservationDto>> _toDto = r => new ReservationDto(
        r.Id, r.Copy.BookId, r.Copy.Book.Title, r.Copy.Book.CoverUrl, r.Copy.BranchId, r.Copy.Branch.NameLt, r.ExpiresAt);

    private LibraryOptions Rules => options.Value;

    public async Task<Result<ReservationDto>> ReserveAsync(Guid userId, int bookId, int branchId, CancellationToken ct)
    {
        if (!await db.Books.AnyAsync(b => b.Id == bookId, ct))
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound);
        }

        if (!await db.Branches.AnyAsync(b => b.Id == branchId, ct))
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BranchNotFound);
        }

        var now = time.GetUtcNow();
        var holdError = await CheckCanHoldAsync(userId, bookId, now, ct);
        if (holdError is not null)
        {
            return holdError;
        }

        // Two requests can pick the same free copy at once; only one can save. The loser is stopped either by the
        // copy's xmin version or by the one-active-reservation-per-copy index, whichever statement hits first. It
        // then tries once more with the next free copy, so it fails only when the branch really has none left.
        for (var attempt = 1; attempt <= MaxReserveAttempts; attempt++)
        {
            // Lowest id first, so which copy gets picked is predictable.
            var copy = await db.Copies
                .Where(c => c.BookId == bookId && c.BranchId == branchId && c.State == CopyState.Available)
                .OrderBy(c => c.Id)
                .FirstOrDefaultAsync(ct);
            if (copy is null)
            {
                return new ServiceError(ErrorKind.Conflict, MessageKeys.NoFreeCopy);
            }

            var reservation = new Reservation
            {
                Copy = copy,
                UserId = userId,
                CreatedAt = now,
                ExpiresAt = PickupDeadlineFrom(now),
            };
            copy.State = CopyState.Reserved;
            db.Reservations.Add(reservation);
            try
            {
                await db.SaveChangesAsync(ct);
                return await db.Reservations.AsNoTracking().Where(r => r.Id == reservation.Id).Select(_toDto).SingleAsync(ct);
            }
            catch (DbUpdateException e) when (e is DbUpdateConcurrencyException
                || e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
            {
                // Forget the failed changes, so the next attempt starts from what is in the database now.
                db.ChangeTracker.Clear();
            }
        }

        return new ServiceError(ErrorKind.Conflict, MessageKeys.CopyTaken);
    }

    public async Task<Result> CancelAsync(Guid userId, int reservationId, CancellationToken ct)
    {
        // Filtered by owner, so someone else's reservation looks the same as one that doesn't exist.
        var reservation = await db.Reservations
            .Include(r => r.Copy)
            .SingleOrDefaultAsync(r => r.Id == reservationId && r.UserId == userId, ct);
        if (reservation is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.ReservationNotFound);
        }

        if (reservation.Status != ReservationStatus.Active)
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.ReservationNotActive);
        }

        reservation.Status = ReservationStatus.Cancelled;
        await ReleaseCopyAsync(reservation.Copy, time.GetUtcNow(), ct);
        await db.SaveChangesAsync(ct);
        return Result.Success;
    }

    public async Task<Result<QueueEntryDto>> JoinQueueAsync(Guid userId, int bookId, int branchId, CancellationToken ct)
    {
        if (!await db.Books.AnyAsync(b => b.Id == bookId, ct))
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound);
        }

        if (!await db.Branches.AnyAsync(b => b.Id == branchId, ct))
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BranchNotFound);
        }

        var now = time.GetUtcNow();
        var holdError = await CheckCanHoldAsync(userId, bookId, now, ct);
        if (holdError is not null)
        {
            return holdError;
        }

        var copiesHere = db.Copies.Where(c => c.BookId == bookId && c.BranchId == branchId);
        // Copies never move between branches, so a branch without one (or with only Lost ones) would never serve the queue.
        if (!await copiesHere.AnyAsync(c => c.State != CopyState.Lost, ct))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.QueueNotHeldAtBranch);
        }

        if (await copiesHere.AnyAsync(c => c.State == CopyState.Available, ct))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.QueueCopyAvailable);
        }

        var entry = new QueueEntry { UserId = userId, BookId = bookId, BranchId = branchId, CreatedAt = now };
        db.QueueEntries.Add(entry);
        await db.SaveChangesAsync(ct);
        return await ToQueueDtos(db.QueueEntries.Where(q => q.Id == entry.Id)).SingleAsync(ct);
    }

    public async Task<Result> LeaveQueueAsync(Guid userId, int entryId, CancellationToken ct)
    {
        // Filtered by owner, so someone else's entry looks the same as one that doesn't exist.
        var deleted = await db.QueueEntries.Where(q => q.Id == entryId && q.UserId == userId).ExecuteDeleteAsync(ct);
        return deleted == 0 ? new ServiceError(ErrorKind.NotFound, MessageKeys.QueueEntryNotFound) : Result.Success;
    }

    public async Task<MyReservationsDto> GetMineAsync(Guid userId, CancellationToken ct)
    {
        var reservations = await db.Reservations.AsNoTracking()
            .Where(r => r.UserId == userId && r.Status == ReservationStatus.Active)
            .OrderBy(r => r.CreatedAt).ThenBy(r => r.Id)
            .Select(_toDto)
            .ToListAsync(ct);
        var queue = await ToQueueDtos(db.QueueEntries.Where(q => q.UserId == userId).OrderBy(q => q.Id)).ToListAsync(ct);
        return new MyReservationsDto(reservations, queue);
    }

    // Safe to run twice or late: it only looks at what is due now. Saves after every copy, because the next
    // release reads the queue from the database; with one save at the end, a person removed from the queue by
    // the first release would still be there for the second and get two copies of the same title.
    public async Task<int> ExpireAndPromoteAsync(CancellationToken ct)
    {
        var now = time.GetUtcNow();
        var expired = await db.Reservations
            .Include(r => r.Copy)
            .Where(r => r.Status == ReservationStatus.Active && r.ExpiresAt <= now)
            .OrderBy(r => r.ExpiresAt).ThenBy(r => r.Id)
            .ToListAsync(ct);
        foreach (var reservation in expired)
        {
            reservation.Status = ReservationStatus.Expired;
            await ReleaseCopyAsync(reservation.Copy, now, ct);
            await db.SaveChangesAsync(ct);
        }

        // Repairs the race the request paths can't see: someone joined the queue while the last copy was being freed.
        var stranded = await db.Copies
            .Where(c => c.State == CopyState.Available && db.QueueEntries.Any(q => q.BookId == c.BookId && q.BranchId == c.BranchId))
            .ToListAsync(ct);
        foreach (var copy in stranded)
        {
            await ReleaseCopyAsync(copy, now, ct);
            await db.SaveChangesAsync(ct);
        }

        return expired.Count;
    }

    // Position = how many people joined the same title + branch queue before this entry, plus one. Same-instant
    // joins are ordered by id, so two entries never share a position.
    private IQueryable<QueueEntryDto> ToQueueDtos(IQueryable<QueueEntry> entries) =>
        entries.AsNoTracking().Select(q => new QueueEntryDto(
            q.Id, q.BookId, q.Book.Title, q.Book.CoverUrl, q.BranchId, q.Branch.NameLt,
            db.QueueEntries.Count(o => o.BookId == q.BookId && o.BranchId == q.BranchId
                && (o.CreatedAt < q.CreatedAt || (o.CreatedAt == q.CreatedAt && o.Id < q.Id))) + 1));

    // A freed copy goes to the first person waiting for its title at its branch, with a fresh pickup window.
    // Anyone overdue is skipped and loses their place (domain.md, Queue); with nobody left it goes back on the shelf.
    // Doesn't save: it joins the caller's SaveChanges, so everything commits together or not at all.
    private async Task ReleaseCopyAsync(Copy copy, DateTimeOffset now, CancellationToken ct)
    {
        var waiting = await db.QueueEntries
            .Where(q => q.BookId == copy.BookId && q.BranchId == copy.BranchId)
            .OrderBy(q => q.CreatedAt).ThenBy(q => q.Id)
            .Select(q => new
            {
                Entry = q,
                IsOverdue = db.Loans.Any(l => l.UserId == q.UserId && l.Status == LoanStatus.Active && l.DueAt < now),
            })
            .ToListAsync(ct);

        foreach (var person in waiting)
        {
            db.QueueEntries.Remove(person.Entry);
            if (!person.IsOverdue)
            {
                // Set even when it already is Reserved: after a confirmed return (M6) it comes from ReturnPending.
                copy.State = CopyState.Reserved;
                db.Reservations.Add(new Reservation { Copy = copy, UserId = person.Entry.UserId, CreatedAt = now, ExpiresAt = PickupDeadlineFrom(now) });
                return;
            }
        }

        copy.State = CopyState.Available;
    }

    private DateTimeOffset PickupDeadlineFrom(DateTimeOffset now) =>
        PickupDeadline.Calculate(now, TimeZoneInfo.FindSystemTimeZoneById(Rules.TimeZone), Rules.PickupWorkingDays);

    // The rules for taking any new hold (reservation or queue entry). A returned loan waiting for confirmation
    // (ReturnPending) is no longer a hold: the student has handed the book back.
    private async Task<ServiceError?> CheckCanHoldAsync(Guid userId, int bookId, DateTimeOffset now, CancellationToken ct)
    {
        var loans = db.Loans.Where(l => l.UserId == userId && l.Status == LoanStatus.Active);
        var reservations = db.Reservations.Where(r => r.UserId == userId && r.Status == ReservationStatus.Active);
        var queueEntries = db.QueueEntries.Where(q => q.UserId == userId);

        // By due date, not the stored Overdue copy state, so it doesn't wait for the daily job.
        if (await loans.AnyAsync(l => l.DueAt < now, ct))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.HoldsOverdue);
        }

        if (await loans.AnyAsync(l => l.Copy.BookId == bookId, ct)
            || await reservations.AnyAsync(r => r.Copy.BookId == bookId, ct)
            || await queueEntries.AnyAsync(q => q.BookId == bookId, ct))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.TitleAlreadyHeld);
        }

        var holds = await loans.CountAsync(ct) + await reservations.CountAsync(ct) + await queueEntries.CountAsync(ct);
        return holds >= Rules.HoldLimit ? new ServiceError(ErrorKind.Conflict, MessageKeys.HoldLimitReached) : null;
    }
}
