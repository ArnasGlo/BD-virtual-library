using System.Net;
using System.Net.Http.Json;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace Library.Api.Tests;

// Same database and fake clock as the reservation tests: borrowing a reserved copy and serving the queue cross over.
[Collection(ReservationsCollection.Name)]
public class LoanTests
{
    private const string Librarian = "dev-librarian-1";

    private readonly ReservationApiFactory _factory;

    public LoanTests(ReservationApiFactory factory)
    {
        _factory = factory;
        factory.ResetClock();
    }

    private DateTimeOffset Now => _factory.Clock.GetUtcNow();

    // ---- Scan ----

    [Fact]
    public async Task Scan_FreeCopy_OffersBorrow()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);

        var scan = await ScanOkAsync(NewReader(), book.NorthCodes[0]);

        Assert.Equal((book.BookId, book.North, CopyState.Available, CopyAction.Borrow), (scan.BookId, scan.BranchId, scan.State, scan.Action));
        // Both names, so the page can show the branch in the reader's language.
        Assert.Equal(("Šiaurės", "North"), (scan.BranchNameLt.Split(' ')[0], scan.BranchNameEn.Split(' ')[0]));
    }

    [Fact]
    public async Task Scan_TypedWithDashesInLowerCase_FindsTheCopy()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var code = book.NorthCodes[0];
        var typed = $"{code[..4]}-{code[4..8]}-{code[8..12]}-{code[12..]}".ToLowerInvariant();

        var scan = await ScanOkAsync(NewReader(), typed);

        Assert.Equal(book.BookId, scan.BookId);
    }

    [Fact]
    public async Task Scan_UnknownCode_Returns404()
    {
        var response = await NewReader().GetAsync("/api/copies/UNKNOWNCODE22222");

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.CopyNotFound);
    }

    [Fact]
    public async Task Scan_CopyReserved_OffersBorrowOnlyToItsHolder()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var holder = NewReader();
        await ReserveOkAsync(holder, book.BookId, book.North);

        Assert.Equal(CopyAction.Borrow, (await ScanOkAsync(holder, book.NorthCodes[0])).Action);
        Assert.Equal(CopyAction.None, (await ScanOkAsync(NewReader(), book.NorthCodes[0])).Action);
    }

    [Fact]
    public async Task Scan_MyReservationPastItsPickupDeadline_OffersNothing()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var holder = NewReader();
        await ReserveOkAsync(holder, book.BookId, book.North);
        // Past the pickup deadline, but the sweep job hasn't expired the reservation yet.
        _factory.Clock.Advance(TimeSpan.FromDays(7));

        Assert.Equal(CopyAction.None, (await ScanOkAsync(holder, book.NorthCodes[0])).Action);
    }

    [Fact]
    public async Task Scan_BorrowedCopy_OffersReturnOnlyToTheBorrower()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var borrower = NewReader();
        await BorrowOkAsync(borrower, book.NorthCodes[0]);

        Assert.Equal(CopyAction.Return, (await ScanOkAsync(borrower, book.NorthCodes[0])).Action);
        Assert.Equal(CopyAction.None, (await ScanOkAsync(NewReader(), book.NorthCodes[0])).Action);
    }

    [Fact]
    public async Task Scan_ReturnedCopy_OffersNothing()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var borrower = NewReader();
        await BorrowOkAsync(borrower, book.NorthCodes[0]);
        await ReturnAsync(borrower, book.NorthCodes[0]);

        var scan = await ScanOkAsync(borrower, book.NorthCodes[0]);

        Assert.Equal((CopyState.ReturnPending, CopyAction.None), (scan.State, scan.Action));
    }

    // ---- Borrow ----

    [Fact]
    public async Task Borrow_FreeCopy_CreatesLoanDueIn30Days()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();

        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);

        Assert.Equal((book.BookId, book.North, LoanStatus.Active, 0), (loan.BookId, loan.BranchId, loan.Status, loan.ExtensionCount));
        Assert.Equal((Now, Now.AddDays(30)), (loan.BorrowedAt, loan.DueAt));
        var details = await reader.GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);
        Assert.Equal(0, Assert.Single(details!.Branches).FreeCopies);
    }

    [Fact]
    public async Task Borrow_UnknownCode_Returns404()
    {
        var response = await BorrowAsync(NewReader(), "UNKNOWNCODE22222");

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.CopyNotFound);
    }

    [Fact]
    public async Task Borrow_MyReservedCopy_PicksUpTheReservation()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await ReserveOkAsync(reader, book.BookId, book.North);

        await BorrowOkAsync(reader, book.NorthCodes[0]);

        Assert.Empty((await GetMyReservationsAsync(reader)).Reservations);
    }

    [Fact]
    public async Task Borrow_MyReservedCopyPastItsPickupDeadline_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await ReserveOkAsync(reader, book.BookId, book.North);
        // The copy belongs to the next person in the queue now, even if the sweep hasn't run yet.
        _factory.Clock.Advance(TimeSpan.FromDays(7));

        var response = await BorrowAsync(reader, book.NorthCodes[0]);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.CopyNotAvailable);
    }

    [Fact]
    public async Task Borrow_MyReservedCopy_AtTheHoldLimit_Succeeds()
    {
        // 4 loans + the reservation = 5: the reservation turns into the loan, so it isn't a sixth hold.
        var reader = NewReader();
        await BorrowBooksAsync(reader, 4);
        var book = await AddBookAsync(copiesAtNorth: 1);
        await ReserveOkAsync(reader, book.BookId, book.North);

        var response = await BorrowAsync(reader, book.NorthCodes[0]);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Borrow_CopyReservedForSomeoneElse_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await ReserveOkAsync(NewReader(), book.BookId, book.North);

        var response = await BorrowAsync(NewReader(), book.NorthCodes[0]);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.CopyNotAvailable);
    }

    [Fact]
    public async Task Borrow_BorrowedCopy_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await BorrowOkAsync(NewReader(), book.NorthCodes[0]);

        var response = await BorrowAsync(NewReader(), book.NorthCodes[0]);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.CopyNotAvailable);
    }

    [Fact]
    public async Task Borrow_AnotherCopyOfTheTitleIReservedAtThatBranch_Returns409()
    {
        // The reservation holds the first copy; the reader picked up the second one from the shelf.
        var book = await AddBookAsync(copiesAtNorth: 2);
        var reader = NewReader();
        await ReserveOkAsync(reader, book.BookId, book.North);

        var response = await BorrowAsync(reader, book.NorthCodes[1]);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.OtherCopyReserved);
    }

    [Fact]
    public async Task Borrow_TitleIReservedAtAnotherBranch_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1, copiesAtSouth: 1);
        var reader = NewReader();
        await ReserveOkAsync(reader, book.BookId, book.South);

        var response = await BorrowAsync(reader, book.NorthCodes[0]);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.TitleAlreadyHeld);
    }

    [Fact]
    public async Task Borrow_TitleIQueueFor_ReplacesMyQueuePlace()
    {
        var book = await AddBookAsync(copiesAtNorth: 1, copiesAtSouth: 1);
        await ReserveOkAsync(NewReader(), book.BookId, book.South);
        var reader = NewReader();
        Assert.Equal(HttpStatusCode.OK, (await reader.PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.South })).StatusCode);

        await BorrowOkAsync(reader, book.NorthCodes[0]);

        Assert.Empty((await GetMyReservationsAsync(reader)).Queue);
    }

    [Fact]
    public async Task Borrow_WithAnOverdueLoan_Returns409()
    {
        var reader = NewReader();
        await BorrowBooksAsync(reader, 1);
        _factory.Clock.Advance(TimeSpan.FromDays(30) + TimeSpan.FromMinutes(1));
        var book = await AddBookAsync(copiesAtNorth: 1);

        var response = await BorrowAsync(reader, book.NorthCodes[0]);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.HoldsOverdue);
    }

    [Fact]
    public async Task Borrow_AtTheHoldLimit_Returns409()
    {
        var reader = NewReader();
        await BorrowBooksAsync(reader, 5);
        var book = await AddBookAsync(copiesAtNorth: 1);

        var response = await BorrowAsync(reader, book.NorthCodes[0]);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.HoldLimitReached);
    }

    [Fact]
    public async Task Borrow_TwoReadersAtOnce_SameCopy_OnlyOneGetsIt()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var (first, second) = (NewReader(), NewReader());
        await Task.WhenAll(first.GetMeAsync(), second.GetMeAsync());

        var responses = await Task.WhenAll(BorrowAsync(first, book.NorthCodes[0]), BorrowAsync(second, book.NorthCodes[0]));

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Conflict], responses.Select(r => r.StatusCode).Order());
        // Which message depends on timing: a true race is caught on save (CopyTaken); if the first already committed,
        // the second sees a borrowed copy (CopyNotAvailable). Either way there is exactly one loan.
        var problem = await responses.Single(r => r.StatusCode == HttpStatusCode.Conflict).Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Contains(problem!.Detail, new[] { MessageKeys.LoanCopyTaken, MessageKeys.CopyNotAvailable });
    }

    // ---- Return ----

    [Fact]
    public async Task Return_MyLoan_WaitsForConfirmationAndFreesTheSlotAtOnce()
    {
        var reader = NewReader();
        var codes = await BorrowBooksAsync(reader, 5);
        var next = await AddBookAsync(copiesAtNorth: 1);

        var response = await ReturnAsync(reader, codes[0]);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var loan = (await response.Content.ReadFromJsonAsync<LoanDto>(LibraryApiFactory.Json))!;
        Assert.Equal((LoanStatus.ReturnPending, Now), (loan.Status, loan.ReturnedAt));
        Assert.Equal(HttpStatusCode.OK, (await BorrowAsync(reader, next.NorthCodes[0])).StatusCode);
    }

    [Fact]
    public async Task Return_OverdueLoan_IsAccepted()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(40));

        var response = await ReturnAsync(reader, book.NorthCodes[0]);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    // ---- Overdue state (background job) ----

    [Fact]
    public async Task MarkOverdue_LoanPastItsDueDate_MarksTheCopyOverdueOnce()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await BorrowOkAsync(NewReader(), book.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(30) + TimeSpan.FromMinutes(1));

        var first = await MarkOverdueAsync();
        var second = await MarkOverdueAsync();

        Assert.True(first >= 1);
        Assert.Equal(0, second);
        Assert.Equal(CopyState.Overdue, (await ScanOkAsync(NewReader(), book.NorthCodes[0])).State);
    }

    [Fact]
    public async Task MarkOverdue_LoanNotYetDue_LeavesTheCopyBorrowed()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await BorrowOkAsync(NewReader(), book.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(30) - TimeSpan.FromMinutes(1));

        await MarkOverdueAsync();

        Assert.Equal(CopyState.Borrowed, (await ScanOkAsync(NewReader(), book.NorthCodes[0])).State);
    }

    [Fact]
    public async Task MarkOverdue_ReturnedLoanPastItsDueDate_StaysReturnPending()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);
        Assert.Equal(HttpStatusCode.OK, (await ReturnAsync(reader, book.NorthCodes[0])).StatusCode);
        _factory.Clock.Advance(TimeSpan.FromDays(40));

        await MarkOverdueAsync();

        Assert.Equal(CopyState.ReturnPending, (await ScanOkAsync(NewReader(), book.NorthCodes[0])).State);
    }

    [Fact]
    public async Task Return_CopyMarkedOverdue_IsOfferedAndWaitsForConfirmation()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(40));
        await MarkOverdueAsync();

        var scan = await ScanOkAsync(reader, book.NorthCodes[0]);
        var response = await ReturnAsync(reader, book.NorthCodes[0]);

        Assert.Equal((CopyState.Overdue, CopyAction.Return), (scan.State, scan.Action));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(CopyState.ReturnPending, (await ScanOkAsync(NewReader(), book.NorthCodes[0])).State);
    }

    [Fact]
    public async Task Return_SomeoneElsesLoan_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await BorrowOkAsync(NewReader(), book.NorthCodes[0]);

        var response = await ReturnAsync(NewReader(), book.NorthCodes[0]);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.NotYourLoan);
    }

    [Fact]
    public async Task Return_Twice_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);
        await ReturnAsync(reader, book.NorthCodes[0]);

        var response = await ReturnAsync(reader, book.NorthCodes[0]);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.AlreadyReturned);
    }

    // ---- Extend ----

    [Fact]
    public async Task Extend_TwiceMovesTheDueDate14DaysEach_TheThirdIs409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);

        await ExtendOkAsync(reader, loan.Id);
        var extended = await ExtendOkAsync(reader, loan.Id);
        var third = await ExtendAsync(reader, loan.Id);

        Assert.Equal((loan.DueAt.AddDays(28), 0, false), (extended.DueAt, extended.ExtensionsLeft, extended.CanExtend));
        await AssertProblemAsync(third, HttpStatusCode.Conflict, MessageKeys.ExtensionLimit);
    }

    [Fact]
    public async Task Extend_OverdueLoan_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(31));

        var response = await ExtendAsync(reader, loan.Id);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.LoanOverdue);
    }

    [Fact]
    public async Task Extend_WhenSomeoneQueuesForTheTitleAtThatBranch_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);
        Assert.Equal(HttpStatusCode.OK, (await NewReader().PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.North })).StatusCode);

        var response = await ExtendAsync(reader, loan.Id);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.QueueWaiting);
    }

    [Fact]
    public async Task Extend_ReturnedLoan_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);
        await ReturnAsync(reader, book.NorthCodes[0]);

        var response = await ExtendAsync(reader, loan.Id);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.LoanNotActive);
    }

    [Fact]
    public async Task Extend_SomeoneElsesLoan_Returns404()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var loan = await BorrowOkAsync(NewReader(), book.NorthCodes[0]);

        var response = await ExtendAsync(NewReader(), loan.Id);

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.LoanNotFound);
    }

    // ---- My loans ----

    [Fact]
    public async Task GetMine_ListsMyOpenLoans_DueFirst_ThenReturned()
    {
        var reader = NewReader();
        var returned = await AddBookAsync(copiesAtNorth: 1);
        await BorrowOkAsync(reader, returned.NorthCodes[0]);
        await ReturnAsync(reader, returned.NorthCodes[0]);
        var confirmed = await AddBookAsync(copiesAtNorth: 1);
        await BorrowOkAsync(reader, confirmed.NorthCodes[0]);
        await ReturnAsync(reader, confirmed.NorthCodes[0]);
        await ConfirmAsync(LibrarianClient(), confirmed.NorthCodes[0]);
        // Borrowed first but extended, so it is due after the next one.
        var extended = await AddBookAsync(copiesAtNorth: 1);
        var extendedLoan = await BorrowOkAsync(reader, extended.NorthCodes[0]);
        await ExtendOkAsync(reader, extendedLoan.Id);
        var dueFirst = await AddBookAsync(copiesAtNorth: 1);
        await BorrowOkAsync(reader, dueFirst.NorthCodes[0]);
        await BorrowBooksAsync(NewReader(), 1);

        var mine = await GetMyLoansAsync(reader);

        // The confirmed loan and someone else's loan are not listed.
        Assert.Equal([dueFirst.BookId, extended.BookId, returned.BookId], mine.Select(l => l.BookId));
        Assert.Equal([LoanStatus.Active, LoanStatus.Active, LoanStatus.ReturnPending], mine.Select(l => l.Status));
    }

    [Fact]
    public async Task GetMine_FreshLoan_CanBeExtendedTwice()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);

        var loan = Assert.Single(await GetMyLoansAsync(reader));

        Assert.Equal((false, 2, true), (loan.IsOverdue, loan.ExtensionsLeft, loan.CanExtend));
        Assert.Equal(Now.AddDays(30), loan.DueAt);
    }

    [Fact]
    public async Task GetMine_OverdueLoan_IsFlaggedAndCannotBeExtended()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(31));

        var loan = Assert.Single(await GetMyLoansAsync(reader));

        Assert.Equal((true, false), (loan.IsOverdue, loan.CanExtend));
    }

    [Fact]
    public async Task GetMine_WhenSomeoneQueuesAtThatBranch_CannotBeExtended()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);
        Assert.Equal(HttpStatusCode.OK, (await NewReader().PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.North })).StatusCode);

        var loan = Assert.Single(await GetMyLoansAsync(reader));

        Assert.Equal((false, 2, false), (loan.IsOverdue, loan.ExtensionsLeft, loan.CanExtend));
    }

    [Fact]
    public async Task GetMine_ReturnedLoan_CannotBeExtended()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);
        await ReturnAsync(reader, book.NorthCodes[0]);

        var loan = Assert.Single(await GetMyLoansAsync(reader));

        Assert.Equal((LoanStatus.ReturnPending, false), (loan.Status, loan.CanExtend));
    }

    // ---- Confirm ----

    [Fact]
    public async Task Confirm_AsLibrarian_PutsTheCopyBackOnTheShelf()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);
        await ReturnAsync(reader, book.NorthCodes[0]);

        var response = await ConfirmAsync(LibrarianClient(), book.NorthCodes[0]);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var scan = await ScanOkAsync(NewReader(), book.NorthCodes[0]);
        Assert.Equal((CopyState.Available, CopyAction.Borrow), (scan.State, scan.Action));
        Assert.DoesNotContain(await GetPendingAsync(), p => p.BookId == book.BookId);
    }

    [Fact]
    public async Task Confirm_WhenSomeoneQueues_ReservesTheCopyForThem()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var borrower = NewReader();
        await BorrowOkAsync(borrower, book.NorthCodes[0]);
        var waiting = NewReader();
        Assert.Equal(HttpStatusCode.OK, (await waiting.PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.North })).StatusCode);
        await ReturnAsync(borrower, book.NorthCodes[0]);

        await ConfirmAsync(LibrarianClient(), book.NorthCodes[0]);

        var mine = await GetMyReservationsAsync(waiting);
        Assert.Empty(mine.Queue);
        Assert.Equal(book.BookId, Assert.Single(mine.Reservations).BookId);
    }

    [Fact]
    public async Task Confirm_CopyNotReturned_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        await BorrowOkAsync(NewReader(), book.NorthCodes[0]);

        var response = await ConfirmAsync(LibrarianClient(), book.NorthCodes[0]);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.NotReturnPending);
    }

    [Fact]
    public async Task Confirm_AsReader_Returns403()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);

        var response = await ConfirmAsync(NewReader(), book.NorthCodes[0]);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    // ---- Pending returns, mismatches, lost ----

    [Fact]
    public async Task Pending_FlagsAMismatchAfter5Days()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);
        await ReturnAsync(reader, book.NorthCodes[0]);

        _factory.Clock.Advance(TimeSpan.FromDays(5) - TimeSpan.FromMinutes(1));
        var early = Assert.Single(await GetPendingAsync(), p => p.BookId == book.BookId);
        _factory.Clock.Advance(TimeSpan.FromMinutes(1));
        var late = Assert.Single(await GetPendingAsync(), p => p.BookId == book.BookId);

        Assert.Equal(book.NorthCodes[0], early.Code);
        Assert.False(early.IsMismatch);
        Assert.True(late.IsMismatch);
    }

    [Fact]
    public async Task Pending_AsReader_Returns403()
    {
        var response = await NewReader().GetAsync("/api/loans/pending");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Lost_Mismatch_MarksTheCopyLost()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);
        await ReturnAsync(reader, book.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(5));

        var response = await LibrarianClient().PostAsync($"/api/loans/{loan.Id}/lost", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(CopyState.Lost, (await ScanOkAsync(reader, book.NorthCodes[0])).State);
        Assert.DoesNotContain(await GetPendingAsync(), p => p.BookId == book.BookId);
    }

    [Fact]
    public async Task Lost_LastCopyAtTheBranch_RemovesTheQueueThere()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);
        await ReturnAsync(reader, book.NorthCodes[0]);
        var waiting = NewReader();
        Assert.Equal(HttpStatusCode.OK, (await waiting.PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.North })).StatusCode);
        _factory.Clock.Advance(TimeSpan.FromDays(5));

        await LibrarianClient().PostAsync($"/api/loans/{loan.Id}/lost", null);

        Assert.Empty((await GetMyReservationsAsync(waiting)).Queue);
    }

    [Fact]
    public async Task Lost_WithAnotherCopyAtTheBranch_KeepsTheQueue()
    {
        var book = await AddBookAsync(copiesAtNorth: 2);
        await BorrowOkAsync(NewReader(), book.NorthCodes[1]);
        var reader = NewReader();
        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);
        await ReturnAsync(reader, book.NorthCodes[0]);
        var waiting = NewReader();
        Assert.Equal(HttpStatusCode.OK, (await waiting.PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.North })).StatusCode);
        _factory.Clock.Advance(TimeSpan.FromDays(5));

        await LibrarianClient().PostAsync($"/api/loans/{loan.Id}/lost", null);

        Assert.Single((await GetMyReservationsAsync(waiting)).Queue);
    }

    [Fact]
    public async Task Lost_BeforeItIsAMismatch_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);
        await ReturnAsync(reader, book.NorthCodes[0]);

        var response = await LibrarianClient().PostAsync($"/api/loans/{loan.Id}/lost", null);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.NotMismatch);
    }

    [Fact]
    public async Task Overdue_ListsActiveLoansPastTheirDueDate()
    {
        var book = await AddBookAsync(copiesAtNorth: 2);
        var late = await BorrowOkAsync(NewReader(), book.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(20));
        var onTime = await BorrowOkAsync(NewReader(), book.NorthCodes[1]);
        _factory.Clock.Advance(TimeSpan.FromDays(11));

        var overdue = await GetOverdueAsync();

        var row = Assert.Single(overdue, o => o.BookId == book.BookId);
        Assert.Equal((late.Id, book.NorthCodes[0], late.DueAt), (row.LoanId, row.Code, row.DueAt));
        Assert.DoesNotContain(overdue, o => o.LoanId == onTime.Id);
    }

    [Fact]
    public async Task Lost_OverdueLoan_ClosesItAndLiftsTheOverdueBlock()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var other = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(31));
        await AssertProblemAsync(await BorrowAsync(reader, other.NorthCodes[0]), HttpStatusCode.Conflict, MessageKeys.HoldsOverdue);

        var response = await LibrarianClient().PostAsync($"/api/loans/{loan.Id}/lost", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(CopyState.Lost, (await ScanOkAsync(reader, book.NorthCodes[0])).State);
        Assert.DoesNotContain(await GetOverdueAsync(), o => o.LoanId == loan.Id);
        // The loan no longer counts, so the reader may borrow again.
        await BorrowOkAsync(reader, other.NorthCodes[0]);
    }

    [Fact]
    public async Task Lost_OverdueLastCopyAtTheBranch_RemovesTheQueueThere()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var loan = await BorrowOkAsync(NewReader(), book.NorthCodes[0]);
        var waiting = NewReader();
        Assert.Equal(HttpStatusCode.OK, (await waiting.PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.North })).StatusCode);
        _factory.Clock.Advance(TimeSpan.FromDays(31));

        await LibrarianClient().PostAsync($"/api/loans/{loan.Id}/lost", null);

        Assert.Empty((await GetMyReservationsAsync(waiting)).Queue);
    }

    [Fact]
    public async Task Lost_LoanNotYetOverdue_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var loan = await BorrowOkAsync(NewReader(), book.NorthCodes[0]);

        var response = await LibrarianClient().PostAsync($"/api/loans/{loan.Id}/lost", null);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.LoanNotOverdue);
    }

    [Fact]
    public async Task Lost_ClosedLoan_Returns409()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var reader = NewReader();
        var loan = await BorrowOkAsync(reader, book.NorthCodes[0]);
        await ReturnAsync(reader, book.NorthCodes[0]);
        Assert.Equal(HttpStatusCode.NoContent, (await ConfirmAsync(LibrarianClient(), book.NorthCodes[0])).StatusCode);

        var response = await LibrarianClient().PostAsync($"/api/loans/{loan.Id}/lost", null);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.LoanNotActive);
    }

    [Fact]
    public async Task Overdue_AsReader_Returns403()
    {
        var response = await NewReader().GetAsync("/api/loans/overdue");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Lost_AsReader_Returns403()
    {
        var response = await NewReader().PostAsync("/api/loans/1/lost", null);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("GET", "/api/copies/ABCD")]
    [InlineData("POST", "/api/loans")]
    [InlineData("POST", "/api/loans/return")]
    [InlineData("POST", "/api/loans/1/extend")]
    [InlineData("POST", "/api/loans/confirm")]
    [InlineData("GET", "/api/loans/pending")]
    [InlineData("GET", "/api/loans/overdue")]
    [InlineData("POST", "/api/loans/1/lost")]
    [InlineData("GET", "/api/me/loans")]
    public async Task Loans_WhenAnonymous_Returns401(string method, string path)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), path) { Content = JsonContent.Create(new { code = "ABCD" }) };

        var response = await _factory.CreateClient().SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private HttpClient NewReader() => _factory.CreateClientAs($"test-{Guid.NewGuid()}");

    // Runs the same method the background job runs, at the fake clock's time.
    private async Task<int> MarkOverdueAsync()
    {
        using var scope = _factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<ILoanService>().MarkOverdueAsync(CancellationToken.None);
    }

    private HttpClient LibrarianClient() => _factory.CreateClientAs(Librarian);

    private Task<TestBook> AddBookAsync(int copiesAtNorth = 0, int copiesAtSouth = 0) =>
        TestData.AddBookAsync(_factory, copiesAtNorth, copiesAtSouth);

    private static Task AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status, string messageKey) =>
        TestData.AssertProblemAsync(response, status, messageKey);

    // Borrows one copy each of `count` new books; returns their codes.
    private async Task<List<string>> BorrowBooksAsync(HttpClient client, int count)
    {
        var codes = new List<string>();
        for (var i = 0; i < count; i++)
        {
            var book = await AddBookAsync(copiesAtNorth: 1);
            await BorrowOkAsync(client, book.NorthCodes[0]);
            codes.Add(book.NorthCodes[0]);
        }

        return codes;
    }

    private static async Task<CopyScanDto> ScanOkAsync(HttpClient client, string code)
    {
        var response = await client.GetAsync($"/api/copies/{code}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<CopyScanDto>(LibraryApiFactory.Json))!;
    }

    private static Task<HttpResponseMessage> BorrowAsync(HttpClient client, string code) =>
        client.PostAsJsonAsync("/api/loans", new { code });

    private static async Task<LoanDto> BorrowOkAsync(HttpClient client, string code)
    {
        var response = await BorrowAsync(client, code);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<LoanDto>(LibraryApiFactory.Json))!;
    }

    private static Task<HttpResponseMessage> ReturnAsync(HttpClient client, string code) =>
        client.PostAsJsonAsync("/api/loans/return", new { code });

    private static Task<HttpResponseMessage> ExtendAsync(HttpClient client, int loanId) =>
        client.PostAsync($"/api/loans/{loanId}/extend", null);

    private static async Task<MyLoanDto> ExtendOkAsync(HttpClient client, int loanId)
    {
        var response = await ExtendAsync(client, loanId);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<MyLoanDto>(LibraryApiFactory.Json))!;
    }

    private static async Task<List<MyLoanDto>> GetMyLoansAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<List<MyLoanDto>>("/api/me/loans", LibraryApiFactory.Json))!;

    private static Task<HttpResponseMessage> ConfirmAsync(HttpClient client, string code) =>
        client.PostAsJsonAsync("/api/loans/confirm", new { code });

    private async Task<List<OverdueLoanDto>> GetOverdueAsync() =>
        (await LibrarianClient().GetFromJsonAsync<List<OverdueLoanDto>>("/api/loans/overdue", LibraryApiFactory.Json))!;

    private async Task<List<PendingReturnDto>> GetPendingAsync() =>
        (await LibrarianClient().GetFromJsonAsync<List<PendingReturnDto>>("/api/loans/pending", LibraryApiFactory.Json))!;

    private static async Task ReserveOkAsync(HttpClient client, int bookId, int branchId) =>
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/reservations", new { bookId, branchId })).StatusCode);

    private static async Task<MyReservationsDto> GetMyReservationsAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<MyReservationsDto>("/api/reservations/mine", LibraryApiFactory.Json))!;
}
