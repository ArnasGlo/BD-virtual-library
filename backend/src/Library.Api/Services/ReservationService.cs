using System.Linq.Expressions;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public class ReservationService(LibraryDbContext db, TimeProvider time, HoldRules holds) : IReservationService
{
    private const int MaxReserveAttempts = 2;

    private static readonly Expression<Func<Reservation, ReservationDto>> _toDto = r => new ReservationDto(
        r.Id, r.Copy.BookId, r.Copy.Book.Title, r.Copy.Book.CoverUrl, r.Copy.BranchId, r.Copy.Branch.NameLt, r.Copy.Branch.NameEn, r.ExpiresAt,
        r.Copy.Code.Substring(r.Copy.Code.Length - 4));

    public async Task<Result<ReservationDto>> ReserveAsync(Guid userId, int bookId, int branchId, CancellationToken ct)
    {
        var now = time.GetUtcNow();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var holdError = await CheckCanHoldAtBranchAsync(userId, bookId, branchId, now, ct);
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
                ExpiresAt = holds.PickupDeadlineFrom(now),
            };
            copy.State = CopyState.Reserved;
            db.Reservations.Add(reservation);
            try
            {
                await db.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
                return await db.Reservations.AsNoTracking().Where(r => r.Id == reservation.Id).Select(_toDto).SingleAsync(ct);
            }
            catch (DbUpdateException e) when (HoldRules.IsLostRace(e))
            {
                // Forget the failed changes, so the next attempt starts from what is in the database now. EF has
                // rolled the transaction back to a savepoint taken before this save, so it is still usable.
                db.ChangeTracker.Clear();
            }
        }

        return new ServiceError(ErrorKind.Conflict, MessageKeys.CopyTaken);
    }

    public async Task<Result> CancelAsync(Guid userId, int reservationId, CancellationToken ct)
    {
        // Something changed the copy between the read and the save: the sweep expired the reservation, a borrow
        // picked it up, or staff touched the copy. Reading again tells which: a finished reservation answers below,
        // one still active is cancelled on fresh data.
        const int attempts = 2;
        for (var attempt = 1; ; attempt++)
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
            await holds.ReleaseCopyAsync(reservation.Copy, time.GetUtcNow(), ct);
            try
            {
                await db.SaveChangesAsync(ct);
                return Result.Success;
            }
            catch (DbUpdateException e) when (HoldRules.IsLostRace(e) && attempt < attempts)
            {
                db.ChangeTracker.Clear();
            }
        }
    }

    public async Task<Result<QueueEntryDto>> JoinQueueAsync(Guid userId, int bookId, int branchId, CancellationToken ct)
    {
        var now = time.GetUtcNow();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var holdError = await CheckCanHoldAtBranchAsync(userId, bookId, branchId, now, ct);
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
        await transaction.CommitAsync(ct);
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

    // Safe to run twice or late: it only looks at what is due now. Each copy is loaded fresh and saved on its own:
    // the next release reads the queue from the database (with one save at the end, a person removed from the queue
    // by the first release would still be there for the second and get two copies of the same title), and a copy
    // that lost a race (its holder cancelled meanwhile) is skipped and retried next run instead of stopping the rest.
    public async Task<int> ExpireAndPromoteAsync(CancellationToken ct)
    {
        var now = time.GetUtcNow();
        var expiredIds = await db.Reservations
            .Where(r => r.Status == ReservationStatus.Active && r.ExpiresAt <= now)
            .OrderBy(r => r.ExpiresAt).ThenBy(r => r.Id)
            .Select(r => r.Id)
            .ToListAsync(ct);
        var expiredCount = 0;
        foreach (var id in expiredIds)
        {
            var reservation = await db.Reservations.Include(r => r.Copy).SingleAsync(r => r.Id == id, ct);
            if (reservation.Status != ReservationStatus.Active)
            {
                continue;
            }

            reservation.Status = ReservationStatus.Expired;
            await holds.ReleaseCopyAsync(reservation.Copy, now, ct);
            if (await TrySaveAsync(ct))
            {
                expiredCount++;
            }
        }

        // Repairs the race the request paths can't see: someone joined the queue while the last copy was being freed.
        var strandedIds = await db.Copies
            .Where(c => c.State == CopyState.Available && db.QueueEntries.Any(q => q.BookId == c.BookId && q.BranchId == c.BranchId))
            .OrderBy(c => c.Id)
            .Select(c => c.Id)
            .ToListAsync(ct);
        foreach (var id in strandedIds)
        {
            var copy = await db.Copies.SingleAsync(c => c.Id == id, ct);
            if (copy.State == CopyState.Available)
            {
                await holds.ReleaseCopyAsync(copy, now, ct);
                await TrySaveAsync(ct);
            }
        }

        return expiredCount;
    }

    private async Task<bool> TrySaveAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
            return true;
        }
        catch (DbUpdateException e) when (HoldRules.IsLostRace(e))
        {
            db.ChangeTracker.Clear();
            return false;
        }
    }

    // Position = how many people joined the same title + branch queue before this entry, plus one. Same-instant
    // joins are ordered by id, so two entries never share a position.
    private IQueryable<QueueEntryDto> ToQueueDtos(IQueryable<QueueEntry> entries) =>
        entries.AsNoTracking().Select(q => new QueueEntryDto(
            q.Id, q.BookId, q.Book.Title, q.Book.CoverUrl, q.BranchId, q.Branch.NameLt, q.Branch.NameEn,
            db.QueueEntries.Count(o => o.BookId == q.BookId && o.BranchId == q.BranchId
                && (o.CreatedAt < q.CreatedAt || (o.CreatedAt == q.CreatedAt && o.Id < q.Id))) + 1));

    // Reservations and queue entries name a branch, so both must exist before the shared hold rules run.
    private async Task<ServiceError?> CheckCanHoldAtBranchAsync(
        Guid userId, int bookId, int branchId, DateTimeOffset now, CancellationToken ct)
    {
        if (!await db.Books.AnyAsync(b => b.Id == bookId, ct))
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound);
        }

        if (!await db.Branches.AnyAsync(b => b.Id == branchId, ct))
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BranchNotFound);
        }

        return await holds.LockUserAndCheckCanHoldAsync(userId, bookId, now, except: null, forBorrow: false, ct);
    }
}
