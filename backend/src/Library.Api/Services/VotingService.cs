using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Library.Api.Services;

// One round per calendar month in Vilnius time. Only VotingRoundJob closes a round and opens the next one
// (CloseDueRoundsAsync); between month end and the job's next run the old round is still open but takes no votes.
public class VotingService(LibraryDbContext db, TimeProvider time, IOptions<LibraryOptions> options) : IVotingService
{
    public async Task<VotingRoundDto> GetCurrentAsync(Guid userId, CancellationToken ct)
    {
        var thisMonth = ThisMonth();
        var round = await OpenRoundAsync(ct);
        var roundId = round?.Id;

        var items = await db.WishlistItems.AsNoTracking()
            .Where(w => w.Status == WishlistStatus.Proposed)
            .Select(w => new
            {
                Item = w,
                HasCover = w.CoverContentType != null,
                Votes = db.Votes.Count(v => v.RoundId == roundId && v.WishlistItemId == w.Id),
            })
            .OrderByDescending(x => x.Votes).ThenBy(x => x.Item.CreatedAt).ThenBy(x => x.Item.Id)
            .Select(x => new VotingItemDto(
                x.Item.Id, x.Item.Title, x.Item.Author, x.Item.CreatedAt, x.Votes, WishlistCover.Url(x.Item.Id, x.Item.Isbn, x.HasCover)))
            .ToListAsync(ct);
        var myVote = await db.Votes
            .Where(v => v.RoundId == roundId && v.UserId == userId)
            .Select(v => (int?)v.WishlistItemId)
            .SingleOrDefaultAsync(ct);

        return new VotingRoundDto(round?.Month ?? thisMonth, round?.Month == thisMonth, myVote, items);
    }

    public async Task<Result> VoteAsync(Guid userId, int wishlistItemId, CancellationToken ct)
    {
        var round = await OpenRoundAsync(ct);
        if (round?.Month != ThisMonth())
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.VotingRoundClosed);
        }

        var status = await db.WishlistItems
            .Where(w => w.Id == wishlistItemId)
            .Select(w => (WishlistStatus?)w.Status)
            .SingleOrDefaultAsync(ct);
        if (status is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.WishlistItemNotFound);
        }

        if (status != WishlistStatus.Proposed)
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.VotingItemNotOpen);
        }

        // One statement, so two requests at once (double click, two tabs) can't both insert: the unique
        // (round, user) index turns the second one into an update of the first one's row.
        var now = time.GetUtcNow();
        try
        {
            await db.Database.ExecuteSqlAsync($"""
                INSERT INTO "Votes" ("RoundId", "UserId", "WishlistItemId", "CastAt")
                VALUES ({round.Id}, {userId}, {wishlistItemId}, {now})
                ON CONFLICT ("RoundId", "UserId")
                DO UPDATE SET "WishlistItemId" = excluded."WishlistItemId", "CastAt" = excluded."CastAt"
                """, ct);
        }
        catch (PostgresException e) when (e.SqlState == PostgresErrorCodes.ForeignKeyViolation)
        {
            // Staff deleted the item after the check above.
            return new ServiceError(ErrorKind.NotFound, MessageKeys.WishlistItemNotFound);
        }

        return Result.Success;
    }

    // Back to no vote, under the same rule as voting: only while this month's round is open. No vote is not an error.
    public async Task<Result> WithdrawVoteAsync(Guid userId, CancellationToken ct)
    {
        var round = await OpenRoundAsync(ct);
        if (round?.Month != ThisMonth())
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.VotingRoundClosed);
        }

        await db.Votes.Where(v => v.RoundId == round.Id && v.UserId == userId).ExecuteDeleteAsync(ct);
        return Result.Success;
    }

    public async Task<IReadOnlyList<VotingWinnerDto>> GetWinnersAsync(CancellationToken ct) =>
        await db.VotingRounds.AsNoTracking()
            .Where(r => r.WinnerItem != null)
            .OrderByDescending(r => r.Month)
            .Select(r => new { r.Month, Item = r.WinnerItem!, HasCover = r.WinnerItem!.CoverContentType != null })
            .Select(x => new VotingWinnerDto(
                x.Month, x.Item.Id, x.Item.Title, x.Item.Author, x.Item.Status, x.Item.BookId,
                WishlistCover.Url(x.Item.Id, x.Item.Isbn, x.HasCover)))
            .ToListAsync(ct);

    public async Task<int> CloseDueRoundsAsync(CancellationToken ct)
    {
        var thisMonth = ThisMonth();
        var closed = 0;
        // A loop, not one step: after the app slept through several month ends, it catches up in a single run.
        // The months it slept through close without a winner, because nobody could vote in them.
        while (true)
        {
            var round = await OpenRoundAsync(ct);
            if (round is null)
            {
                await OpenFirstRoundAsync(thisMonth, ct);
                return closed;
            }

            if (round.Month >= thisMonth)
            {
                return closed;
            }

            if (await CloseAsync(round.Id, ct))
            {
                closed++;
            }
        }
    }

    // Winner = most votes; a tie goes to the item proposed earliest, then the lower id, so the result never depends
    // on row order. No votes, no winner. The winner leaves voting; the others stay and start the next round at zero,
    // since votes belong to a round. Returns false when another run closed this round first.
    private async Task<bool> CloseAsync(int roundId, CancellationToken ct)
    {
        var now = time.GetUtcNow();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // Claims the round. A second run at the same time waits on the row lock until this transaction commits,
        // then sees ClosedAt already set, updates nothing and leaves (its transaction rolls back on dispose).
        var claimed = await db.VotingRounds
            .Where(r => r.Id == roundId && r.ClosedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(r => r.ClosedAt, now), ct);
        if (claimed == 0)
        {
            return false;
        }

        var round = await db.VotingRounds.SingleAsync(r => r.Id == roundId, ct);
        var winnerId = await db.WishlistItems
            .Where(w => w.Status == WishlistStatus.Proposed)
            .Select(w => new { w.Id, w.CreatedAt, Votes = db.Votes.Count(v => v.RoundId == round.Id && v.WishlistItemId == w.Id) })
            .Where(x => x.Votes > 0)
            .OrderByDescending(x => x.Votes)
            .ThenBy(x => x.CreatedAt).ThenBy(x => x.Id)
            .Select(x => (int?)x.Id)
            .FirstOrDefaultAsync(ct);

        round.WinnerItemId = winnerId;
        if (winnerId is not null)
        {
            var winner = await db.WishlistItems.SingleAsync(w => w.Id == winnerId, ct);
            winner.Status = WishlistStatus.Won;
        }

        db.VotingRounds.Add(new VotingRound { Month = round.Month.AddMonths(1) });
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return true;
    }

    // Only on an empty table (a fresh database). If two runs race here, the unique Month index lets one insert.
    private async Task OpenFirstRoundAsync(DateOnly thisMonth, CancellationToken ct)
    {
        db.VotingRounds.Add(new VotingRound { Month = thisMonth });
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            db.ChangeTracker.Clear();
        }
    }

    private Task<VotingRound?> OpenRoundAsync(CancellationToken ct) =>
        db.VotingRounds.AsNoTracking().Where(r => r.ClosedAt == null).OrderBy(r => r.Month).FirstOrDefaultAsync(ct);

    private DateOnly ThisMonth()
    {
        var local = TimeZoneInfo.ConvertTime(time.GetUtcNow(), TimeZoneInfo.FindSystemTimeZoneById(options.Value.TimeZone));
        return new DateOnly(local.Year, local.Month, 1);
    }
}
