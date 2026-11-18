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
                ExpiresAt = PickupDeadline.Calculate(now, TimeZoneInfo.FindSystemTimeZoneById(Rules.TimeZone), Rules.PickupWorkingDays),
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

    public async Task<MyReservationsDto> GetMineAsync(Guid userId, CancellationToken ct) =>
        new(await db.Reservations.AsNoTracking()
            .Where(r => r.UserId == userId && r.Status == ReservationStatus.Active)
            .OrderBy(r => r.CreatedAt).ThenBy(r => r.Id)
            .Select(_toDto)
            .ToListAsync(ct));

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
