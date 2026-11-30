using System.Net;
using System.Net.Http.Json;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Library.Api.Tests;

// The clock is Monday 2026-11-16 10:00 in Vilnius, so "this year" is 2026 and the 12 months run Dec 2025 – Nov 2026.
[Collection(ReservationsCollection.Name)]
public class DashboardTests
{
    private readonly ReservationApiFactory _factory;

    public DashboardTests(ReservationApiFactory factory)
    {
        _factory = factory;
        factory.ResetClock();
    }

    private static DateTimeOffset Vilnius(int year, int month, int day, int hour = 12) =>
        new DateTimeOffset(year, month, day, hour, 0, 0, TimeSpan.FromHours(2)).ToUniversalTime();

    [Fact]
    public async Task NewReader_GetsZerosAndTwelveEmptyMonths()
    {
        var dashboard = await GetDashboardAsync(NewReader());

        Assert.Equal((0, 0, 0, 0, 0), (dashboard.BorrowedCount, dashboard.DueSoonCount, dashboard.OverdueCount, dashboard.ReadThisYear, dashboard.ReadLastYearToDate));
        Assert.Null(dashboard.MostUrgentLoan);
        Assert.Empty(dashboard.TopCategories);
        Assert.Equal(12, dashboard.BooksPerMonth.Count);
        Assert.Equal((new DateOnly(2025, 12, 1), new DateOnly(2026, 11, 1)), (dashboard.BooksPerMonth[0].Month, dashboard.BooksPerMonth[^1].Month));
        Assert.All(dashboard.BooksPerMonth, m => Assert.Equal(0, m.Count));
    }

    [Fact]
    public async Task ActiveLoans_DueWithinThreeDaysCountAsDueSoon_AndTheSoonestIsMostUrgent()
    {
        var first = await TestData.AddBookAsync(_factory, copiesAtNorth: 1);
        var second = await TestData.AddBookAsync(_factory, copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, first.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(10));
        await BorrowOkAsync(reader, second.NorthCodes[0]);
        // The first loan is due in 2 days, the second in 12.
        _factory.Clock.Advance(TimeSpan.FromDays(18));

        var dashboard = await GetDashboardAsync(reader);

        Assert.Equal((2, 1, 0), (dashboard.BorrowedCount, dashboard.DueSoonCount, dashboard.OverdueCount));
        Assert.Equal((first.BookId, 2, false), (dashboard.MostUrgentLoan!.BookId, dashboard.MostUrgentLoan.DaysLeft, dashboard.MostUrgentLoan.IsOverdue));
    }

    [Fact]
    public async Task OverdueLoan_IsCountedApartFromDueSoon_AndIsMostUrgent()
    {
        var book = await TestData.AddBookAsync(_factory, copiesAtNorth: 1);
        var reader = NewReader();
        await BorrowOkAsync(reader, book.NorthCodes[0]);
        _factory.Clock.Advance(TimeSpan.FromDays(31));

        var dashboard = await GetDashboardAsync(reader);

        Assert.Equal((1, 0, 1), (dashboard.BorrowedCount, dashboard.DueSoonCount, dashboard.OverdueCount));
        Assert.Equal((-1, true), (dashboard.MostUrgentLoan!.DaysLeft, dashboard.MostUrgentLoan.IsOverdue));
    }

    [Fact]
    public async Task ReturnedLoans_AreReadInTheirVilniusMonthAndYear()
    {
        var reader = NewReader();
        var userId = (await reader.GetMeAsync()).Id;
        var category = await AddCategoryAsync();
        await AddReturnedLoanAsync(userId, category, Vilnius(2025, 2, 1));   // last year by this date, before the 12 months
        await AddReturnedLoanAsync(userId, category, Vilnius(2025, 11, 16)); // last year by this date (today a year ago)
        await AddReturnedLoanAsync(userId, category, Vilnius(2025, 12, 5));  // last year after this date, first month shown
        // 22:30 UTC on 31 December is already 1 January in Vilnius.
        await AddReturnedLoanAsync(userId, category, new DateTimeOffset(2025, 12, 31, 22, 30, 0, TimeSpan.Zero));
        await AddReturnedLoanAsync(userId, category, Vilnius(2026, 3, 1));
        await AddReturnedLoanAsync(userId, category, Vilnius(2026, 3, 20), LoanStatus.ReturnPending);
        // Scanned as returned but never found on the shelf: not read.
        await AddReturnedLoanAsync(userId, category, Vilnius(2026, 3, 25), LoanStatus.Lost);

        var dashboard = await GetDashboardAsync(reader);

        Assert.Equal((3, 2), (dashboard.ReadThisYear, dashboard.ReadLastYearToDate));
        var months = dashboard.BooksPerMonth.ToDictionary(m => m.Month, m => m.Count);
        Assert.Equal((1, 1, 2), (months[new DateOnly(2025, 12, 1)], months[new DateOnly(2026, 1, 1)], months[new DateOnly(2026, 3, 1)]));
        Assert.Equal(4, dashboard.BooksPerMonth.Sum(m => m.Count));
    }

    [Fact]
    public async Task TopCategories_AreTheFiveMostBorrowedInTwelveMonths()
    {
        var reader = NewReader();
        var userId = (await reader.GetMeAsync()).Id;
        var categories = new List<Category>();
        for (var i = 0; i < 6; i++)
        {
            categories.Add(await AddCategoryAsync());
        }

        // Borrow counts 6, 5, 4, 3, 2, 1, plus an old loan that would make the last one the top if it counted.
        for (var i = 0; i < 6; i++)
        {
            for (var n = 0; n < 6 - i; n++)
            {
                await AddReturnedLoanAsync(userId, categories[i], Vilnius(2026, 10, 1));
            }
        }

        for (var n = 0; n < 10; n++)
        {
            await AddReturnedLoanAsync(userId, categories[5], Vilnius(2025, 10, 1));
        }

        var dashboard = await GetDashboardAsync(reader);

        Assert.Equal(categories.Take(5).Select(c => c.NameLt), dashboard.TopCategories.Select(c => c.NameLt));
        Assert.Equal([6, 5, 4, 3, 2], dashboard.TopCategories.Select(c => c.Count));
        Assert.Equal(categories[0].NameEn, dashboard.TopCategories[0].NameEn);
    }

    [Fact]
    public async Task Reader_GetsNoLibraryStats()
    {
        Assert.Null((await GetDashboardAsync(NewReader())).Library);
    }

    [Fact]
    public async Task Staff_GetLibraryStats()
    {
        // Other tests' rows share this database and change as the clock moves (loans turn overdue, reservations
        // expire), so each check compares counts taken at the same clock time.
        var librarian = _factory.CreateClientAs("dev-librarian-1");
        var overdueBook = await TestData.AddBookAsync(_factory, copiesAtNorth: 1);
        var returnedBook = await TestData.AddBookAsync(_factory, copiesAtNorth: 1);
        var reservedBook = await TestData.AddBookAsync(_factory, copiesAtNorth: 1);
        var start = (await GetDashboardAsync(librarian)).Library!;
        await BorrowOkAsync(NewReader(), overdueBook.NorthCodes[0]);
        var borrowed = (await GetDashboardAsync(librarian)).Library!;
        Assert.Equal((start.ActiveLoans + 1, start.Overdue), (borrowed.ActiveLoans, borrowed.Overdue));

        _factory.Clock.Advance(TimeSpan.FromDays(31));
        var before = (await GetDashboardAsync(librarian)).Library!;
        Assert.True(before.Overdue >= borrowed.Overdue + 1);
        var returner = NewReader();
        await BorrowOkAsync(returner, returnedBook.NorthCodes[0]);
        Assert.Equal(HttpStatusCode.OK, (await returner.PostAsJsonAsync("/api/loans/return", new CopyCodeRequest { Code = returnedBook.NorthCodes[0] })).StatusCode);
        var reserve = await NewReader().PostAsJsonAsync("/api/reservations", new CreateReservationRequest { BookId = reservedBook.BookId, BranchId = reservedBook.North });
        Assert.True(reserve.IsSuccessStatusCode);

        var after = (await GetDashboardAsync(librarian)).Library!;

        Assert.Equal(
            (before.ActiveLoans, before.Overdue, before.PendingReturns + 1, before.ReservationsWaiting + 1),
            (after.ActiveLoans, after.Overdue, after.PendingReturns, after.ReservationsWaiting));
    }

    private HttpClient NewReader() => _factory.CreateClientAs($"test-{Guid.NewGuid()}");

    private static async Task<DashboardDto> GetDashboardAsync(HttpClient client)
    {
        var response = await client.GetAsync("/api/dashboard");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<DashboardDto>(LibraryApiFactory.Json))!;
    }

    private static async Task BorrowOkAsync(HttpClient client, string code)
    {
        var response = await client.PostAsJsonAsync("/api/loans", new CopyCodeRequest { Code = code });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private async Task<Category> AddCategoryAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var tag = Guid.NewGuid().ToString("N")[..8];
        var category = new Category { NameLt = $"Kategorija {tag}", NameEn = $"Category {tag}" };
        db.Categories.Add(category);
        await db.SaveChangesAsync();
        return category;
    }

    // A past loan written straight to the database: the fake clock can't go back to last year.
    private async Task AddReturnedLoanAsync(Guid userId, Category category, DateTimeOffset returnedAt, LoanStatus status = LoanStatus.Closed)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var book = new Book { Title = "Skaityta", Author = "Autorius", Language = BookLanguage.Lt, CoverUrl = "", CategoryId = category.Id };
        var copy = new Copy { Code = CopyCode.NewCode(), Book = book, BranchId = await db.Branches.Select(b => b.Id).FirstAsync() };
        db.Loans.Add(new Loan
        {
            Copy = copy,
            UserId = userId,
            BorrowedAt = returnedAt.AddDays(-14),
            DueAt = returnedAt.AddDays(16),
            ReturnedAt = returnedAt,
            ConfirmedAt = status == LoanStatus.Closed ? returnedAt : null,
            Status = status,
        });
        await db.SaveChangesAsync();
    }
}
