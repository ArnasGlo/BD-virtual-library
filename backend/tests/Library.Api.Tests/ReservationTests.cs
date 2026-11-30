using System.Net;
using System.Net.Http.Json;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Library.Api.Tests;

[Collection(ReservationsCollection.Name)]
public class ReservationTests
{
    private readonly ReservationApiFactory _factory;

    public ReservationTests(ReservationApiFactory factory)
    {
        _factory = factory;
        // Every test starts on the same Monday morning.
        factory.ResetClock();
    }

    [Fact]
    public async Task Reserve_FreeCopy_ReservesItUntilThePickupDeadline()
    {
        var book = await AddBookAsync(copiesAtNorth: 2);
        var reader = NewReader();

        var response = await reader.PostAsJsonAsync("/api/reservations", new { book.BookId, BranchId = book.North });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var reservation = (await response.Content.ReadFromJsonAsync<ReservationDto>(LibraryApiFactory.Json))!;
        Assert.Equal((book.BookId, book.North), (reservation.BookId, reservation.BranchId));
        // Reserved on Monday: Tuesday and Wednesday to pick up, so it ends at Thursday 00:00 in Vilnius.
        Assert.Equal(new DateTimeOffset(2026, 11, 19, 0, 0, 0, TimeSpan.FromHours(2)), reservation.ExpiresAt);
        var details = await reader.GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);
        Assert.Equal(1, Assert.Single(details!.Branches).FreeCopies);
    }

    [Fact]
    public async Task Reserve_ShowsOnlyTheLastFourCharactersOfTheReservedCopysCode()
    {
        // Enough to find the copy on the shelf, too little to borrow it from home by typing the code in.
        var book = await AddBookAsync(copiesAtNorth: 1);

        var reservation = await ReserveOkAsync(NewReader(), book.BookId, book.North);

        Assert.Equal(book.NorthCodes[0][^4..], reservation.CopyCodeTail);
    }

    [Fact]
    public async Task Reserve_WhenNoCopyIsFreeAtTheBranch_Returns409()
    {
        // The free copy is at the other branch; reserving is per branch.
        var book = await AddBookAsync(copiesAtSouth: 1);

        var response = await ReserveAsync(NewReader(), book.BookId, book.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.NoFreeCopy);
    }

    [Fact]
    public async Task Reserve_UnknownBook_Returns404()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);

        var response = await ReserveAsync(NewReader(), 999_999, book.North);

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.BookNotFound);
    }

    [Fact]
    public async Task Reserve_UnknownBranch_Returns404()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);

        var response = await ReserveAsync(NewReader(), book.BookId, 999_999);

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.BranchNotFound);
    }

    [Theory]
    [InlineData("reservation")]
    [InlineData("queue")]
    [InlineData("loan")]
    public async Task Reserve_TitleAlreadyHeld_Returns409(string heldAs)
    {
        // One hold per title across all branches (VIKO rule 18.3), so the other branch doesn't help.
        var book = await AddBookAsync(copiesAtNorth: 1, copiesAtSouth: 1);
        var reader = NewReader();
        var userId = (await reader.GetMeAsync()).Id;
        switch (heldAs)
        {
            case "reservation":
                Assert.Equal(HttpStatusCode.OK, (await ReserveAsync(reader, book.BookId, book.South)).StatusCode);
                break;
            case "queue":
                await AddQueueEntryAsync(userId, book.BookId, book.South);
                break;
            default:
                await AddLoanAsync(userId, book.BookId, book.South, LoanStatus.Active, dueIn: TimeSpan.FromDays(10));
                break;
        }

        var response = await ReserveAsync(reader, book.BookId, book.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.TitleAlreadyHeld);
    }

    [Fact]
    public async Task Reserve_TitleReturnedButNotYetConfirmed_IsAllowed()
    {
        // The reader already scanned the return; waiting for the librarian doesn't block them.
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await AddLoanAsync((await reader.GetMeAsync()).Id, book.BookId, book.North, LoanStatus.ReturnPending, dueIn: TimeSpan.FromDays(10));

        var response = await ReserveAsync(reader, book.BookId, book.North);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Reserve_WithFiveHolds_Returns409()
    {
        // Two loans, two reservations and a queue entry, each a different title: the limit of 5.
        var reader = NewReader();
        var userId = (await reader.GetMeAsync()).Id;
        foreach (var _ in Enumerable.Range(0, 2))
        {
            var loaned = await AddBookAsync();
            await AddLoanAsync(userId, loaned.BookId, loaned.North, LoanStatus.Active, dueIn: TimeSpan.FromDays(10));
            var reserved = await AddBookAsync(copiesAtNorth: 1);
            Assert.Equal(HttpStatusCode.OK, (await ReserveAsync(reader, reserved.BookId, reserved.North)).StatusCode);
        }

        var queued = await AddBookAsync();
        await AddQueueEntryAsync(userId, queued.BookId, queued.North);
        var sixth = await AddBookAsync(copiesAtNorth: 1);

        var response = await ReserveAsync(reader, sixth.BookId, sixth.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.HoldLimitReached);
    }

    [Fact]
    public async Task Reserve_WithOverdueLoan_Returns409()
    {
        var overdueBook = await AddBookAsync();
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await AddLoanAsync((await reader.GetMeAsync()).Id, overdueBook.BookId, overdueBook.North, LoanStatus.Active, dueIn: TimeSpan.FromDays(-1));

        var response = await ReserveAsync(reader, book.BookId, book.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.HoldsOverdue);
    }

    [Fact]
    public async Task Reserve_TwoReadersAtOnce_ForTheLastCopy_OnlyOneGetsIt()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var (first, second) = (NewReader(), NewReader());
        await Task.WhenAll(first.GetMeAsync(), second.GetMeAsync());

        var responses = await Task.WhenAll(ReserveAsync(first, book.BookId, book.North), ReserveAsync(second, book.BookId, book.North));

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Conflict], responses.Select(r => r.StatusCode).Order());
        await AssertProblemAsync(responses.Single(r => r.StatusCode == HttpStatusCode.Conflict), HttpStatusCode.Conflict, MessageKeys.NoFreeCopy);
    }

    [Fact]
    public async Task Reserve_TwoReadersAtOnce_WithTwoFreeCopies_BothGetOne()
    {
        // Both requests pick the same lowest-id copy; the loser retries with the next free one.
        var book = await AddBookAsync(copiesAtNorth: 2);
        var (first, second) = (NewReader(), NewReader());
        await Task.WhenAll(first.GetMeAsync(), second.GetMeAsync());

        var responses = await Task.WhenAll(ReserveAsync(first, book.BookId, book.North), ReserveAsync(second, book.BookId, book.North));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
    }

    [Fact]
    public async Task Reserve_SameReaderTwiceAtOnce_SameTitleAtTwoBranches_OnlyOneSucceeds()
    {
        // A double click or two tabs: both requests would pass the one-per-title check if they ran side by side.
        var book = await AddBookAsync(copiesAtNorth: 1, copiesAtSouth: 1);
        var reader = NewReader();
        await reader.GetMeAsync();

        var responses = await Task.WhenAll(ReserveAsync(reader, book.BookId, book.North), ReserveAsync(reader, book.BookId, book.South));

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Conflict], responses.Select(r => r.StatusCode).Order());
        await AssertProblemAsync(responses.Single(r => r.StatusCode == HttpStatusCode.Conflict), HttpStatusCode.Conflict, MessageKeys.TitleAlreadyHeld);
    }

    [Fact]
    public async Task JoinQueue_SameReaderTwiceAtOnce_OnlyOneSucceeds()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await ReserveOkAsync(NewReader(), book.BookId, book.North);
        var reader = NewReader();
        await reader.GetMeAsync();

        var responses = await Task.WhenAll(JoinQueueAsync(reader, book.BookId, book.North), JoinQueueAsync(reader, book.BookId, book.North));

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Conflict], responses.Select(r => r.StatusCode).Order());
        await AssertProblemAsync(responses.Single(r => r.StatusCode == HttpStatusCode.Conflict), HttpStatusCode.Conflict, MessageKeys.TitleAlreadyHeld);
    }

    [Fact]
    public async Task GetMine_ListsOnlyMyReservationsOldestFirst()
    {
        var (first, second, someoneElses) = (await AddBookAsync(copiesAtNorth: 1), await AddBookAsync(copiesAtSouth: 1), await AddBookAsync(copiesAtNorth: 1));
        var reader = NewReader();
        await ReserveAsync(reader, first.BookId, first.North);
        _factory.Clock.Advance(TimeSpan.FromMinutes(5));
        await ReserveAsync(reader, second.BookId, second.South);
        await ReserveAsync(NewReader(), someoneElses.BookId, someoneElses.North);

        var mine = await reader.GetFromJsonAsync<MyReservationsDto>("/api/reservations/mine", LibraryApiFactory.Json);

        Assert.Equal([(first.BookId, first.North), (second.BookId, second.South)], mine!.Reservations.Select(r => (r.BookId, r.BranchId)));
    }

    [Fact]
    public async Task Cancel_MyReservation_FreesTheCopy()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var reservation = await ReserveOkAsync(reader, book.BookId, book.North);

        var response = await reader.PostAsync($"/api/reservations/{reservation.Id}/cancel", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var mine = await reader.GetFromJsonAsync<MyReservationsDto>("/api/reservations/mine", LibraryApiFactory.Json);
        Assert.Empty(mine!.Reservations);
        var details = await reader.GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);
        Assert.Equal(1, Assert.Single(details!.Branches).FreeCopies);
    }

    [Fact]
    public async Task Cancel_SomeoneElsesReservation_Returns404()
    {
        // 404, not 403: a stranger shouldn't learn that the reservation exists.
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reservation = await ReserveOkAsync(NewReader(), book.BookId, book.North);

        var response = await NewReader().PostAsync($"/api/reservations/{reservation.Id}/cancel", null);

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.ReservationNotFound);
    }

    [Fact]
    public async Task Cancel_Twice_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var reservation = await ReserveOkAsync(reader, book.BookId, book.North);
        await reader.PostAsync($"/api/reservations/{reservation.Id}/cancel", null);

        var response = await reader.PostAsync($"/api/reservations/{reservation.Id}/cancel", null);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.ReservationNotActive);
    }

    [Fact]
    public async Task Cancel_WithPeopleInQueue_ReservesTheCopyForTheFirstWithAFreshWindow()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var (ieva, mantas, lukas) = (NewReader(), NewReader(), NewReader());
        var reservation = await ReserveOkAsync(ieva, book.BookId, book.North);
        await JoinQueueAsync(mantas, book.BookId, book.North);
        await JoinQueueAsync(lukas, book.BookId, book.North);
        _factory.Clock.Advance(TimeSpan.FromDays(2)); // Wednesday morning

        await ieva.PostAsync($"/api/reservations/{reservation.Id}/cancel", null);

        // Counted from Wednesday, not from Ieva's Monday: Thursday and Friday to pick up.
        var mantasMine = await GetMineAsync(mantas);
        Assert.Empty(mantasMine.Queue);
        var mantasReservation = Assert.Single(mantasMine.Reservations);
        Assert.Equal(new DateTimeOffset(2026, 11, 21, 0, 0, 0, TimeSpan.FromHours(2)), mantasReservation.ExpiresAt);
        Assert.Equal(1, Assert.Single((await GetMineAsync(lukas)).Queue).Position);
        var details = await ieva.GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);
        Assert.Equal(0, Assert.Single(details!.Branches).FreeCopies);
    }

    [Fact]
    public async Task Cancel_WhenFirstInQueueIsOverdue_SkipsThemAndServesTheNext()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var (ieva, mantas, lukas) = (NewReader(), NewReader(), NewReader());
        var reservation = await ReserveOkAsync(ieva, book.BookId, book.North);
        await JoinQueueAsync(mantas, book.BookId, book.North);
        await JoinQueueAsync(lukas, book.BookId, book.North);
        // Mantas joined while in good standing; a loan of another book went overdue since.
        var otherBook = await AddBookAsync();
        await AddLoanAsync((await mantas.GetMeAsync()).Id, otherBook.BookId, otherBook.North, LoanStatus.Active, dueIn: TimeSpan.FromDays(-1));

        await ieva.PostAsync($"/api/reservations/{reservation.Id}/cancel", null);

        var mantasMine = await GetMineAsync(mantas);
        Assert.Empty(mantasMine.Reservations);
        Assert.Empty(mantasMine.Queue);
        Assert.Single((await GetMineAsync(lukas)).Reservations);
    }

    [Fact]
    public async Task Sweep_BeforeTheDeadline_LeavesTheReservation()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await ReserveOkAsync(reader, book.BookId, book.North);
        _factory.Clock.Advance(_untilThursdayMidnight - TimeSpan.FromMinutes(1)); // Wednesday 23:59

        await SweepAsync();

        Assert.Single((await GetMineAsync(reader)).Reservations);
    }

    [Fact]
    public async Task Sweep_AtTheDeadline_ExpiresTheReservationAndFreesTheCopy()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await ReserveOkAsync(reader, book.BookId, book.North);
        _factory.Clock.Advance(_untilThursdayMidnight);

        await SweepAsync();

        Assert.Empty((await GetMineAsync(reader)).Reservations);
        var details = await reader.GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);
        Assert.Equal(1, Assert.Single(details!.Branches).FreeCopies);
    }

    [Fact]
    public async Task CancelWhileTheSweepExpiresIt_EitherWinsButNeverFails()
    {
        // The sweep can expire the reservation between the cancel's "still active" check and its save.
        for (var i = 0; i < 20; i++)
        {
            _factory.ResetClock();
            var book = await AddBookAsync(copiesAtNorth: 1);
            var reader = NewReader();
            var reservation = await ReserveOkAsync(reader, book.BookId, book.North);
            _factory.Clock.Advance(_untilThursdayMidnight);

            var cancelling = reader.PostAsync($"/api/reservations/{reservation.Id}/cancel", null);
            await Task.WhenAll(cancelling, SweepAsync());

            var cancel = await cancelling;
            Assert.True(cancel.StatusCode is HttpStatusCode.NoContent or HttpStatusCode.Conflict, $"cancel {cancel.StatusCode}");
            if (cancel.StatusCode == HttpStatusCode.Conflict)
            {
                await AssertProblemAsync(cancel, HttpStatusCode.Conflict, MessageKeys.ReservationNotActive);
            }

            Assert.Empty((await GetMineAsync(reader)).Reservations);
            var details = await reader.GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);
            Assert.Equal(1, Assert.Single(details!.Branches).FreeCopies);
        }
    }

    [Fact]
    public async Task Sweep_ExpiredReservation_PassesTheCopyToTheQueue_AndASecondRunChangesNothing()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var (ieva, mantas, lukas) = (NewReader(), NewReader(), NewReader());
        await ReserveOkAsync(ieva, book.BookId, book.North);
        await JoinQueueAsync(mantas, book.BookId, book.North);
        await JoinQueueAsync(lukas, book.BookId, book.North);
        _factory.Clock.Advance(_untilThursdayMidnight);

        await SweepAsync();
        await SweepAsync();

        // Reserved on Thursday: Friday and Monday to pick up.
        var mantasReservation = Assert.Single((await GetMineAsync(mantas)).Reservations);
        Assert.Equal(new DateTimeOffset(2026, 11, 24, 0, 0, 0, TimeSpan.FromHours(2)), mantasReservation.ExpiresAt);
        Assert.Equal(1, Assert.Single((await GetMineAsync(lukas)).Queue).Position);
    }

    [Fact]
    public async Task Sweep_TwoCopiesFreedAtOnce_GivesTheOnlyPersonWaitingJustOne()
    {
        var book = await AddBookAsync(copiesAtNorth: 2);
        await ReserveOkAsync(NewReader(), book.BookId, book.North);
        await ReserveOkAsync(NewReader(), book.BookId, book.North);
        var mantas = NewReader();
        await JoinQueueAsync(mantas, book.BookId, book.North);
        _factory.Clock.Advance(_untilThursdayMidnight);

        await SweepAsync();

        Assert.Single((await GetMineAsync(mantas)).Reservations);
        var details = await mantas.GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);
        Assert.Equal(1, Assert.Single(details!.Branches).FreeCopies);
    }

    [Fact]
    public async Task Sweep_FreeCopyWithSomeoneWaiting_ReservesItForThem()
    {
        // The race the request paths can't see: someone joined the queue while the last copy was being freed.
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await AddQueueEntryAsync((await reader.GetMeAsync()).Id, book.BookId, book.North);

        await SweepAsync();

        var mine = await GetMineAsync(reader);
        Assert.Single(mine.Reservations);
        Assert.Empty(mine.Queue);
    }

    [Fact]
    public async Task Sweep_WhenOneCopyFails_StillServesTheRest()
    {
        // Broken data on purpose: the copy says Available but is still on an active reservation, so promoting
        // someone onto it breaks the one-active-reservation-per-copy index. It is created first, so it fails first.
        var broken = await AddBookAsync(copiesAtNorth: 1);
        var healthy = await AddBookAsync(copiesAtNorth: 1);
        await ReserveOkAsync(NewReader(), broken.BookId, broken.North);
        await SetCopyStateAsync(broken.BookId, CopyState.Available);
        var waitingForHealthy = NewReader();
        await AddQueueEntryAsync((await NewReader().GetMeAsync()).Id, broken.BookId, broken.North);
        await AddQueueEntryAsync((await waitingForHealthy.GetMeAsync()).Id, healthy.BookId, healthy.North);

        await SweepAsync();

        Assert.Single((await GetMineAsync(waitingForHealthy)).Reservations);
    }

    [Fact]
    public async Task JoinQueue_WhenNoCopyIsFree_GivesPositionsInJoiningOrder()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await ReserveOkAsync(NewReader(), book.BookId, book.North);

        // Same fake-clock instant for both: the earlier id breaks the tie.
        var first = await JoinQueueAsync(NewReader(), book.BookId, book.North);
        var second = await JoinQueueAsync(NewReader(), book.BookId, book.North);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(1, (await first.Content.ReadFromJsonAsync<QueueEntryDto>(LibraryApiFactory.Json))!.Position);
        Assert.Equal(2, (await second.Content.ReadFromJsonAsync<QueueEntryDto>(LibraryApiFactory.Json))!.Position);
    }

    [Fact]
    public async Task JoinQueue_WhenACopyIsFree_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);

        var response = await JoinQueueAsync(NewReader(), book.BookId, book.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.QueueCopyAvailable);
    }

    [Fact]
    public async Task JoinQueue_AtBranchWithoutTheBook_Returns409()
    {
        // Waiting at North would never end: copies are fixed to their home branch.
        var book = await AddBookAsync(copiesAtSouth: 1);
        await ReserveOkAsync(NewReader(), book.BookId, book.South);

        var response = await JoinQueueAsync(NewReader(), book.BookId, book.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.QueueNotHeldAtBranch);
    }

    [Fact]
    public async Task JoinQueue_Twice_Returns409()
    {
        // The hold rules are shared with reserving; joining twice is "title already held".
        var book = await AddBookAsync(copiesAtNorth: 1);
        await ReserveOkAsync(NewReader(), book.BookId, book.North);
        var reader = NewReader();
        await JoinQueueAsync(reader, book.BookId, book.North);

        var response = await JoinQueueAsync(reader, book.BookId, book.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.TitleAlreadyHeld);
    }

    [Fact]
    public async Task GetMine_ListsMyQueueEntriesWithPosition()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await ReserveOkAsync(NewReader(), book.BookId, book.North);
        await JoinQueueAsync(NewReader(), book.BookId, book.North);
        var reader = NewReader();
        await JoinQueueAsync(reader, book.BookId, book.North);

        var mine = await reader.GetFromJsonAsync<MyReservationsDto>("/api/reservations/mine", LibraryApiFactory.Json);

        var entry = Assert.Single(mine!.Queue);
        Assert.Equal((book.BookId, book.North, 2), (entry.BookId, entry.BranchId, entry.Position));
    }

    [Fact]
    public async Task LeaveQueue_MovesEveryoneBehindUp()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await ReserveOkAsync(NewReader(), book.BookId, book.North);
        var (leaving, staying) = (NewReader(), NewReader());
        var entry = (await (await JoinQueueAsync(leaving, book.BookId, book.North)).Content.ReadFromJsonAsync<QueueEntryDto>(LibraryApiFactory.Json))!;
        await JoinQueueAsync(staying, book.BookId, book.North);

        var response = await leaving.DeleteAsync($"/api/queue/{entry.Id}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var leavingMine = await leaving.GetFromJsonAsync<MyReservationsDto>("/api/reservations/mine", LibraryApiFactory.Json);
        Assert.Empty(leavingMine!.Queue);
        var stayingMine = await staying.GetFromJsonAsync<MyReservationsDto>("/api/reservations/mine", LibraryApiFactory.Json);
        Assert.Equal(1, Assert.Single(stayingMine!.Queue).Position);
    }

    [Fact]
    public async Task LeaveQueue_SomeoneElsesEntry_Returns404()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await ReserveOkAsync(NewReader(), book.BookId, book.North);
        var entry = (await (await JoinQueueAsync(NewReader(), book.BookId, book.North)).Content.ReadFromJsonAsync<QueueEntryDto>(LibraryApiFactory.Json))!;

        var response = await NewReader().DeleteAsync($"/api/queue/{entry.Id}");

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.QueueEntryNotFound);
    }

    [Theory]
    [InlineData("GET", "/api/reservations/mine")]
    [InlineData("POST", "/api/reservations")]
    [InlineData("POST", "/api/queue")]
    [InlineData("DELETE", "/api/queue/1")]
    public async Task Reservations_WhenAnonymous_Returns401(string method, string path)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), path) { Content = JsonContent.Create(new { bookId = 1, branchId = 1 }) };

        var response = await _factory.CreateClient().SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    // From Monday 10:00 to Thursday 00:00 in Vilnius: the end of a Monday reservation's pickup window.
    private static readonly TimeSpan _untilThursdayMidnight = TimeSpan.FromDays(2) + TimeSpan.FromHours(14);

    // Runs the same method the background job runs, at the fake clock's time.
    private async Task SweepAsync()
    {
        using var scope = _factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<IReservationService>().ExpireAndPromoteAsync(CancellationToken.None);
    }

    private HttpClient NewReader() => _factory.CreateClientAs($"test-{Guid.NewGuid()}");

    // A loan on a new copy of the book; dueIn is relative to the fake clock, so a negative value makes it overdue.
    private async Task AddLoanAsync(Guid userId, int bookId, int branchId, LoanStatus status, TimeSpan dueIn)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var now = _factory.Clock.GetUtcNow();
        var copy = new Copy
        {
            Code = CopyCode.NewCode(),
            BookId = bookId,
            BranchId = branchId,
            State = status == LoanStatus.Active ? CopyState.Borrowed : CopyState.ReturnPending,
        };
        // A returned loan always has its return time (the staff list reads it).
        var returnedAt = status == LoanStatus.ReturnPending ? now : (DateTimeOffset?)null;
        db.Loans.Add(new Loan { Copy = copy, UserId = userId, BorrowedAt = now.AddDays(-20), DueAt = now + dueIn, ReturnedAt = returnedAt, Status = status });
        await db.SaveChangesAsync();
    }

    private async Task SetCopyStateAsync(int bookId, CopyState state)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await db.Copies.Where(c => c.BookId == bookId).ExecuteUpdateAsync(s => s.SetProperty(c => c.State, state));
    }

    private async Task AddQueueEntryAsync(Guid userId, int bookId, int branchId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        db.QueueEntries.Add(new QueueEntry { UserId = userId, BookId = bookId, BranchId = branchId, CreatedAt = _factory.Clock.GetUtcNow() });
        await db.SaveChangesAsync();
    }

    private static Task<HttpResponseMessage> ReserveAsync(HttpClient client, int bookId, int branchId) =>
        client.PostAsJsonAsync("/api/reservations", new { bookId, branchId });

    private static async Task<MyReservationsDto> GetMineAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<MyReservationsDto>("/api/reservations/mine", LibraryApiFactory.Json))!;

    private static Task<HttpResponseMessage> JoinQueueAsync(HttpClient client, int bookId, int branchId) =>
        client.PostAsJsonAsync("/api/queue", new { bookId, branchId });

    private static async Task<ReservationDto> ReserveOkAsync(HttpClient client, int bookId, int branchId)
    {
        var response = await ReserveAsync(client, bookId, branchId);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<ReservationDto>(LibraryApiFactory.Json))!;
    }

    private static Task AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status, string messageKey) =>
        TestData.AssertProblemAsync(response, status, messageKey);

    private Task<TestBook> AddBookAsync(int copiesAtNorth = 0, int copiesAtSouth = 0) =>
        TestData.AddBookAsync(_factory, copiesAtNorth, copiesAtSouth);
}
