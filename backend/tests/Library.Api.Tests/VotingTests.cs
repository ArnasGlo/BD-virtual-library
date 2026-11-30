using System.Net;
using System.Net.Http.Json;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static Library.Api.Tests.TestData;

namespace Library.Api.Tests;

[Collection(VotingCollection.Name)]
public class VotingTests(VotingApiFactory factory) : IAsyncLifetime
{
    private static readonly TimeSpan _vilniusWinter = TimeSpan.FromHours(2);
    private static readonly DateOnly _november = new(2026, 11, 1);

    public Task InitializeAsync() => factory.ResetVotingAsync();

    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task Vote_CountsItAndMarksItAsMine()
    {
        var item = await AddItemAsync();
        var reader = NewReader();

        var response = await VoteAsync(reader, item);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var round = await GetCurrentAsync(reader);
        Assert.Equal((_november, true, item), (round.Month, round.IsOpen, round.MyVoteItemId));
        Assert.Equal(1, Assert.Single(round.Items).Votes);
        Assert.Null((await GetCurrentAsync(NewReader())).MyVoteItemId);
    }

    [Fact]
    public async Task Vote_Again_MovesTheVoteToTheOtherBook()
    {
        var (first, second) = (await AddItemAsync(), await AddItemAsync());
        var reader = NewReader();
        await VoteAsync(reader, first);

        await VoteAsync(reader, second);

        var round = await GetCurrentAsync(reader);
        Assert.Equal(second, round.MyVoteItemId);
        Assert.Equal([(second, 1), (first, 0)], round.Items.Select(i => (i.Id, i.Votes)));
    }

    [Fact]
    public async Task Vote_TwiceAtOnce_KeepsOneVote()
    {
        // A double click or two tabs: the unique (round, user) index leaves one row, whichever request wins.
        var (first, second) = (await AddItemAsync(), await AddItemAsync());
        var reader = NewReader();
        await reader.GetMeAsync();

        var responses = await Task.WhenAll(VoteAsync(reader, first), VoteAsync(reader, second));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.NoContent, r.StatusCode));
        Assert.Equal(1, (await GetCurrentAsync(reader)).Items.Sum(i => i.Votes));
    }

    [Fact]
    public async Task Withdraw_RemovesOnlyMyVote()
    {
        var item = await AddItemAsync();
        var (reader, other) = (NewReader(), NewReader());
        await VoteAsync(reader, item);
        await VoteAsync(other, item);

        var response = await reader.DeleteAsync("/api/voting/current/vote");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var round = await GetCurrentAsync(reader);
        Assert.Null(round.MyVoteItemId);
        Assert.Equal(1, Assert.Single(round.Items).Votes);
        Assert.Equal(item, (await GetCurrentAsync(other)).MyVoteItemId);
    }

    [Fact]
    public async Task Withdraw_WithoutAVote_ChangesNothing()
    {
        await AddItemAsync();

        var response = await NewReader().DeleteAsync("/api/voting/current/vote");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task Withdraw_AfterMonthEndBeforeTheJobClosedTheRound_Returns409AndKeepsTheVote()
    {
        // Like voting: once the month has ended in Vilnius the result is fixed, even before the job closes the round.
        var item = await AddItemAsync();
        var reader = NewReader();
        await VoteAsync(reader, item);
        factory.StartClockAt(new DateTimeOffset(2026, 12, 1, 0, 10, 0, _vilniusWinter));

        var response = await reader.DeleteAsync("/api/voting/current/vote");

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.VotingRoundClosed);
        Assert.Equal(1, Assert.Single((await GetCurrentAsync(reader)).Items).Votes);
    }

    [Fact]
    public async Task Current_ListsProposedItemsByVotesThenOldestFirst()
    {
        var oldest = await AddItemAsync(daysAgo: 30);
        var popular = await AddItemAsync(daysAgo: 1);
        var newest = await AddItemAsync(daysAgo: 0);
        await AddItemAsync(status: WishlistStatus.Won);
        await VoteAsync(NewReader(), popular);

        var round = await GetCurrentAsync(NewReader());

        Assert.Equal([popular, oldest, newest], round.Items.Select(i => i.Id));
    }

    [Fact]
    public async Task Vote_ForAnItemThatIsNoLongerProposed_Returns409()
    {
        var won = await AddItemAsync(status: WishlistStatus.Won);

        var response = await VoteAsync(NewReader(), won);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.VotingItemNotOpen);
    }

    [Fact]
    public async Task Vote_UnknownItem_Returns404()
    {
        var response = await VoteAsync(NewReader(), 999_999);

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.WishlistItemNotFound);
    }

    [Fact]
    public async Task Vote_LateOnTheLastEveningInVilnius_StillCounts()
    {
        var item = await AddItemAsync();
        factory.StartClockAt(new DateTimeOffset(2026, 11, 30, 23, 30, 0, _vilniusWinter));

        var response = await VoteAsync(NewReader(), item);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task Vote_AfterMonthEndBeforeTheJobClosedTheRound_Returns409()
    {
        // Still November in UTC, already December in Vilnius. The result must stay what it was at month end.
        var item = await AddItemAsync();
        var reader = NewReader();
        factory.StartClockAt(new DateTimeOffset(2026, 12, 1, 0, 10, 0, _vilniusWinter));

        var response = await VoteAsync(reader, item);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.VotingRoundClosed);
        Assert.False((await GetCurrentAsync(reader)).IsOpen);
    }

    [Fact]
    public async Task Close_BeforeMonthEnd_ChangesNothing()
    {
        var item = await AddItemAsync();
        await VoteAsync(NewReader(), item);

        await CloseDueRoundsAsync();
        await CloseDueRoundsAsync();

        var round = await GetCurrentAsync(NewReader());
        Assert.Equal((_november, true, 1), (round.Month, round.IsOpen, Assert.Single(round.Items).Votes));
    }

    [Fact]
    public async Task Close_AfterMonthEnd_MostVotesWinsAndTheNextRoundStartsWithoutVotes()
    {
        var (winner, other) = (await AddItemAsync(), await AddItemAsync());
        await VoteAsync(NewReader(), winner);
        await VoteAsync(NewReader(), winner);
        await VoteAsync(NewReader(), other);
        factory.StartClockAt(new DateTimeOffset(2026, 12, 1, 0, 30, 0, _vilniusWinter));

        await CloseDueRoundsAsync();

        var reader = NewReader();
        var round = await GetCurrentAsync(reader);
        Assert.Equal((new DateOnly(2026, 12, 1), true), (round.Month, round.IsOpen));
        // The winner leaves voting; the other stays with its votes reset.
        Assert.Equal((other, 0), (Assert.Single(round.Items).Id, round.Items[0].Votes));
        var won = Assert.Single(await GetWinnersAsync(reader));
        Assert.Equal((_november, winner, WishlistStatus.Won), (won.Month, won.ItemId, won.Status));
    }

    [Fact]
    public async Task Close_Tie_TheItemProposedEarliestWins()
    {
        var newer = await AddItemAsync(daysAgo: 2);
        var older = await AddItemAsync(daysAgo: 5);
        await VoteAsync(NewReader(), newer);
        await VoteAsync(NewReader(), older);

        var winners = await CloseNovemberAsync();

        Assert.Equal(older, Assert.Single(winners).ItemId);
    }

    [Fact]
    public async Task Close_TieProposedAtTheSameMoment_TheLowerIdWins()
    {
        // Rare, but the result must never depend on the order the database happens to return rows in.
        var first = await AddItemAsync(daysAgo: 3);
        var second = await AddItemAsync(daysAgo: 3);
        await VoteAsync(NewReader(), second);
        await VoteAsync(NewReader(), first);

        var winners = await CloseNovemberAsync();

        Assert.Equal(first, Assert.Single(winners).ItemId);
    }

    [Fact]
    public async Task Close_NoVotes_NoWinnerAndTheItemsStay()
    {
        var item = await AddItemAsync();

        var winners = await CloseNovemberAsync();

        Assert.Empty(winners);
        Assert.Equal(item, Assert.Single((await GetCurrentAsync(NewReader())).Items).Id);
    }

    [Fact]
    public async Task Close_TwoRunsAtOnce_CloseTheRoundOnce()
    {
        // Startup run and a timer tick (or two app instances) overlapping: one closes, the other finds nothing to do.
        var item = await AddItemAsync();
        await VoteAsync(NewReader(), item);
        factory.StartClockAt(new DateTimeOffset(2026, 12, 1, 9, 0, 0, _vilniusWinter));

        await Task.WhenAll(CloseDueRoundsAsync(), CloseDueRoundsAsync());

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var rounds = await db.VotingRounds.OrderBy(r => r.Month).Select(r => new { r.Month, r.ClosedAt, r.WinnerItemId }).ToListAsync();
        Assert.Equal([_november, new DateOnly(2026, 12, 1)], rounds.Select(r => r.Month));
        Assert.Equal((item, (DateTimeOffset?)null), (rounds[0].WinnerItemId, rounds[1].ClosedAt));
    }

    [Fact]
    public async Task Close_AfterSleepingThroughTwoMonthEnds_CatchesUpInOneRun()
    {
        var item = await AddItemAsync();
        await VoteAsync(NewReader(), item);
        factory.StartClockAt(new DateTimeOffset(2027, 1, 3, 12, 0, 0, _vilniusWinter));

        await CloseDueRoundsAsync();

        // December had nobody voting (the app was asleep), so it closes without a winner.
        var round = await GetCurrentAsync(NewReader());
        Assert.Equal((new DateOnly(2027, 1, 1), true), (round.Month, round.IsOpen));
        Assert.Equal([(_november, item)], (await GetWinnersAsync(NewReader())).Select(w => (w.Month, w.ItemId)));
    }

    [Fact]
    public async Task Close_NoRoundYet_OpensThisMonthsRound()
    {
        // A fresh production database: the catalog seed has no rounds, the job's first run opens one.
        using (var scope = factory.Services.CreateScope())
        {
            await scope.ServiceProvider.GetRequiredService<LibraryDbContext>().VotingRounds.ExecuteDeleteAsync();
        }

        await CloseDueRoundsAsync();

        var round = await GetCurrentAsync(NewReader());
        Assert.Equal((_november, true), (round.Month, round.IsOpen));
    }

    [Fact]
    public async Task Current_WithoutSignIn_Returns401()
    {
        var response = await factory.CreateClient().GetAsync("/api/voting/current");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private HttpClient NewReader() => factory.CreateClientAs($"test-{Guid.NewGuid()}");

    private static Task<HttpResponseMessage> VoteAsync(HttpClient client, int itemId) =>
        client.PutAsJsonAsync("/api/voting/current/vote", new { WishlistItemId = itemId });

    private static async Task<VotingRoundDto> GetCurrentAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<VotingRoundDto>("/api/voting/current", LibraryApiFactory.Json))!;

    private static async Task<List<VotingWinnerDto>> GetWinnersAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<List<VotingWinnerDto>>("/api/voting/winners", LibraryApiFactory.Json))!;

    // What VotingRoundJob runs on each tick.
    private async Task CloseDueRoundsAsync()
    {
        using var scope = factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<IVotingService>().CloseDueRoundsAsync(CancellationToken.None);
    }

    private async Task<List<VotingWinnerDto>> CloseNovemberAsync()
    {
        factory.StartClockAt(new DateTimeOffset(2026, 12, 1, 0, 30, 0, _vilniusWinter));
        await CloseDueRoundsAsync();
        return await GetWinnersAsync(NewReader());
    }

    private async Task<int> AddItemAsync(int daysAgo = 10, WishlistStatus status = WishlistStatus.Proposed)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var item = new WishlistItem
        {
            Title = $"Knyga {Guid.NewGuid():N}"[..14],
            Author = "Autorius",
            Status = status,
            CreatedAt = factory.Clock.GetUtcNow().AddDays(-daysAgo),
        };
        db.WishlistItems.Add(item);
        await db.SaveChangesAsync();
        return item.Id;
    }
}
