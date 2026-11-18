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
        var student = NewStudent();

        var response = await student.PostAsJsonAsync("/api/reservations", new { book.BookId, BranchId = book.North });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var reservation = (await response.Content.ReadFromJsonAsync<ReservationDto>(LibraryApiFactory.Json))!;
        Assert.Equal((book.BookId, book.North), (reservation.BookId, reservation.BranchId));
        // Reserved on Monday: Tuesday and Wednesday to pick up, so it ends at Thursday 00:00 in Vilnius.
        Assert.Equal(new DateTimeOffset(2026, 11, 19, 0, 0, 0, TimeSpan.FromHours(2)), reservation.ExpiresAt);
        var details = await student.GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);
        Assert.Equal(1, Assert.Single(details!.Branches).FreeCopies);
    }

    [Fact]
    public async Task Reserve_WhenNoCopyIsFreeAtTheBranch_Returns409()
    {
        // The free copy is at the other branch; reserving is per branch.
        var book = await AddBookAsync(copiesAtSouth: 1);

        var response = await ReserveAsync(NewStudent(), book.BookId, book.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.NoFreeCopy);
    }

    [Fact]
    public async Task Reserve_UnknownBook_Returns404()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);

        var response = await ReserveAsync(NewStudent(), 999_999, book.North);

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.BookNotFound);
    }

    [Fact]
    public async Task Reserve_UnknownBranch_Returns404()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);

        var response = await ReserveAsync(NewStudent(), book.BookId, 999_999);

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
        var student = NewStudent();
        var userId = (await student.GetMeAsync()).Id;
        switch (heldAs)
        {
            case "reservation":
                Assert.Equal(HttpStatusCode.OK, (await ReserveAsync(student, book.BookId, book.South)).StatusCode);
                break;
            case "queue":
                await AddQueueEntryAsync(userId, book.BookId, book.South);
                break;
            default:
                await AddLoanAsync(userId, book.BookId, book.South, LoanStatus.Active, dueIn: TimeSpan.FromDays(10));
                break;
        }

        var response = await ReserveAsync(student, book.BookId, book.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.TitleAlreadyHeld);
    }

    [Fact]
    public async Task Reserve_TitleReturnedButNotYetConfirmed_IsAllowed()
    {
        // The student already scanned the return; waiting for the librarian doesn't block them.
        var book = await AddBookAsync(copiesAtNorth: 1);
        var student = NewStudent();
        await AddLoanAsync((await student.GetMeAsync()).Id, book.BookId, book.North, LoanStatus.ReturnPending, dueIn: TimeSpan.FromDays(10));

        var response = await ReserveAsync(student, book.BookId, book.North);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Reserve_WithFiveHolds_Returns409()
    {
        // Two loans, two reservations and a queue entry, each a different title: the limit of 5.
        var student = NewStudent();
        var userId = (await student.GetMeAsync()).Id;
        foreach (var _ in Enumerable.Range(0, 2))
        {
            var loaned = await AddBookAsync();
            await AddLoanAsync(userId, loaned.BookId, loaned.North, LoanStatus.Active, dueIn: TimeSpan.FromDays(10));
            var reserved = await AddBookAsync(copiesAtNorth: 1);
            Assert.Equal(HttpStatusCode.OK, (await ReserveAsync(student, reserved.BookId, reserved.North)).StatusCode);
        }

        var queued = await AddBookAsync();
        await AddQueueEntryAsync(userId, queued.BookId, queued.North);
        var sixth = await AddBookAsync(copiesAtNorth: 1);

        var response = await ReserveAsync(student, sixth.BookId, sixth.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.HoldLimitReached);
    }

    [Fact]
    public async Task Reserve_WithOverdueLoan_Returns409()
    {
        var overdueBook = await AddBookAsync();
        var book = await AddBookAsync(copiesAtNorth: 1);
        var student = NewStudent();
        await AddLoanAsync((await student.GetMeAsync()).Id, overdueBook.BookId, overdueBook.North, LoanStatus.Active, dueIn: TimeSpan.FromDays(-1));

        var response = await ReserveAsync(student, book.BookId, book.North);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.HoldsOverdue);
    }

    [Fact]
    public async Task Reserve_TwoStudentsAtOnce_ForTheLastCopy_OnlyOneGetsIt()
    {
        var book = await AddBookAsync(copiesAtNorth: 1);
        var (first, second) = (NewStudent(), NewStudent());
        await Task.WhenAll(first.GetMeAsync(), second.GetMeAsync());

        var responses = await Task.WhenAll(ReserveAsync(first, book.BookId, book.North), ReserveAsync(second, book.BookId, book.North));

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Conflict], responses.Select(r => r.StatusCode).Order());
        await AssertProblemAsync(responses.Single(r => r.StatusCode == HttpStatusCode.Conflict), HttpStatusCode.Conflict, MessageKeys.NoFreeCopy);
    }

    [Fact]
    public async Task Reserve_TwoStudentsAtOnce_WithTwoFreeCopies_BothGetOne()
    {
        // Both requests pick the same lowest-id copy; the loser retries with the next free one.
        var book = await AddBookAsync(copiesAtNorth: 2);
        var (first, second) = (NewStudent(), NewStudent());
        await Task.WhenAll(first.GetMeAsync(), second.GetMeAsync());

        var responses = await Task.WhenAll(ReserveAsync(first, book.BookId, book.North), ReserveAsync(second, book.BookId, book.North));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
    }

    [Fact]
    public async Task GetMine_ListsOnlyMyReservationsOldestFirst()
    {
        var (first, second, someoneElses) = (await AddBookAsync(copiesAtNorth: 1), await AddBookAsync(copiesAtSouth: 1), await AddBookAsync(copiesAtNorth: 1));
        var student = NewStudent();
        await ReserveAsync(student, first.BookId, first.North);
        _factory.Clock.Advance(TimeSpan.FromMinutes(5));
        await ReserveAsync(student, second.BookId, second.South);
        await ReserveAsync(NewStudent(), someoneElses.BookId, someoneElses.North);

        var mine = await student.GetFromJsonAsync<MyReservationsDto>("/api/reservations/mine", LibraryApiFactory.Json);

        Assert.Equal([(first.BookId, first.North), (second.BookId, second.South)], mine!.Reservations.Select(r => (r.BookId, r.BranchId)));
    }

    [Theory]
    [InlineData("GET", "/api/reservations/mine")]
    [InlineData("POST", "/api/reservations")]
    public async Task Reservations_WhenAnonymous_Returns401(string method, string path)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), path) { Content = JsonContent.Create(new { bookId = 1, branchId = 1 }) };

        var response = await _factory.CreateClient().SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private HttpClient NewStudent() => _factory.CreateClientAs($"test-{Guid.NewGuid()}");

    // A loan on a new copy of the book; dueIn is relative to the fake clock, so a negative value makes it overdue.
    private async Task AddLoanAsync(Guid userId, int bookId, int branchId, LoanStatus status, TimeSpan dueIn)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var now = _factory.Clock.GetUtcNow();
        var copy = new Copy
        {
            Code = CopyCodeGenerator.NewCode(),
            BookId = bookId,
            BranchId = branchId,
            State = status == LoanStatus.Active ? CopyState.Borrowed : CopyState.ReturnPending,
        };
        db.Loans.Add(new Loan { Copy = copy, UserId = userId, BorrowedAt = now.AddDays(-20), DueAt = now + dueIn, Status = status });
        await db.SaveChangesAsync();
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

    private static async Task AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status, string messageKey)
    {
        Assert.Equal(status, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal(messageKey, problem!.Detail);
    }

    // A new book with Available copies at two new branches, so no other test touches its counts.
    private async Task<TestBook> AddBookAsync(int copiesAtNorth = 0, int copiesAtSouth = 0)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var tag = Guid.NewGuid().ToString("N")[..8];

        var north = new Branch { NameLt = $"Šiaurės {tag}", NameEn = $"North {tag}", Address = "Šiaurės g. 1" };
        var south = new Branch { NameLt = $"Pietų {tag}", NameEn = $"South {tag}", Address = "Pietų g. 1" };
        var book = new Book
        {
            Title = $"Knyga {tag}",
            Author = "Autorius",
            Language = BookLanguage.Lt,
            CoverUrl = "https://example.com/cover.jpg",
            Category = await db.Categories.FirstAsync(),
        };
        db.AddRange(north, south, book);
        db.Copies.AddRange(Enumerable.Range(0, copiesAtNorth).Select(_ => NewCopy(book, north)));
        db.Copies.AddRange(Enumerable.Range(0, copiesAtSouth).Select(_ => NewCopy(book, south)));
        await db.SaveChangesAsync();

        return new TestBook(book.Id, north.Id, south.Id);
    }

    private static Copy NewCopy(Book book, Branch branch) => new() { Code = CopyCodeGenerator.NewCode(), Book = book, Branch = branch };

    private sealed record TestBook(int BookId, int North, int South);
}
