using Library.Api.Data;
using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Library.Api.Services;

// Rules shared by reservations and loans: who may take a new hold, and who gets a copy when it frees up.
// Neither method saves: the caller saves inside its own transaction, so everything commits together or not at all.
public class HoldRules(LibraryDbContext db, IOptions<LibraryOptions> options)
{
    private LibraryOptions Rules => options.Value;

    // Someone else changed the same copy first: its xmin version moved, or a one-open-row-per-copy index (reservation
    // or loan) already has a row. Any other database error is a real failure and is not hidden.
    public static bool IsLostRace(DbUpdateException e) =>
        e is DbUpdateConcurrencyException || e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation };

    // The rules for taking any new hold (reservation, queue entry or loan), so all three follow the same ones.
    // Must run inside the transaction that saves the hold: the lock on the person's own row makes a second request
    // from them (double click, two tabs) wait until the first commits, so it sees that hold and the checks hold.
    // A returned loan waiting for confirmation (ReturnPending) is no longer a hold: the book has been handed back.
    // `except` is the reservation a borrow is picking up: it turns into the loan, so it isn't a second hold. A borrow
    // also replaces the person's own queue place for the title, so `forBorrow` leaves that out of the title check.
    public async Task<ServiceError?> LockUserAndCheckCanHoldAsync(
        Guid userId, int bookId, DateTimeOffset now, Reservation? except, bool forBorrow, CancellationToken ct)
    {
        await db.Database.ExecuteSqlAsync($"""SELECT 1 FROM "Users" WHERE "Id" = {userId} FOR UPDATE""", ct);

        var exceptId = except?.Id;
        var loans = db.Loans.Where(l => l.UserId == userId && l.Status == LoanStatus.Active);
        var reservations = db.Reservations.Where(r => r.UserId == userId && r.Status == ReservationStatus.Active && r.Id != exceptId);
        var queueEntries = db.QueueEntries.Where(q => q.UserId == userId && !(forBorrow && q.BookId == bookId));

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

    // A freed copy goes to the first person waiting for its title at its branch, with a fresh pickup window.
    // Anyone overdue is skipped and loses their place (domain.md, Queue); with nobody left it goes back on the shelf.
    public async Task ReleaseCopyAsync(Copy copy, DateTimeOffset now, CancellationToken ct)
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
                // Set even when it already is Reserved: after a confirmed return it comes from ReturnPending.
                copy.State = CopyState.Reserved;
                db.Reservations.Add(new Reservation { Copy = copy, UserId = person.Entry.UserId, CreatedAt = now, ExpiresAt = PickupDeadlineFrom(now) });
                return;
            }
        }

        copy.State = CopyState.Available;
    }

    public DateTimeOffset PickupDeadlineFrom(DateTimeOffset now) =>
        PickupDeadline.Calculate(now, TimeZoneInfo.FindSystemTimeZoneById(Rules.TimeZone), Rules.PickupWorkingDays);
}
