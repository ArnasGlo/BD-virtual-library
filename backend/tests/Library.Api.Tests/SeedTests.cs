using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Data.Seed;
using Library.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;

namespace Library.Api.Tests;

[Collection(ApiCollection.Name)]
public class SeedTests(LibraryApiFactory factory)
{
    [Fact]
    public async Task Startup_SeedsReferenceData()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();

        Assert.Equal(8, await db.Branches.CountAsync());
        Assert.Equal(12, await db.Categories.CountAsync());
        Assert.Equal(108, await db.Books.CountAsync());
        Assert.Equal(5, await db.Users.CountAsync(u => u.ExternalId.StartsWith("dev-")));
    }

    [Fact]
    public async Task Startup_GivesEveryBookACover()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();

        Assert.False(await db.Books.AnyAsync(b => b.CoverUrl == ""));
    }

    [Fact]
    public async Task Startup_SeedsCopiesInEveryState()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();

        var states = await db.Copies.Select(c => c.State).Distinct().ToListAsync();

        Assert.Superset(
            new HashSet<CopyState>
            {
                CopyState.Available, CopyState.Reserved, CopyState.Borrowed, CopyState.Overdue, CopyState.ReturnPending,
            },
            states.ToHashSet());
    }

    [Fact]
    public async Task SeedAsync_RunTwice_DoesNotDuplicate()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var copiesBefore = await db.Copies.CountAsync();

        await DemoSeeder.SeedAsync(db, TimeProvider.System, withPeople: true, CancellationToken.None);

        Assert.Equal(108, await db.Books.CountAsync());
        Assert.Equal(copiesBefore, await db.Copies.CountAsync());
    }

    [Fact]
    public async Task SeedAsync_WithoutPeople_SeedsOnlyTheCatalog()
    {
        await using var db = factory.CreateEmptyDatabase("seed_without_people");
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();

        await DemoSeeder.SeedAsync(db, TimeProvider.System, withPeople: false, CancellationToken.None);

        Assert.Equal(8, await db.Branches.CountAsync());
        Assert.Equal(108, await db.Books.CountAsync());
        Assert.True(await db.Copies.AnyAsync());
        Assert.False(await db.Copies.AnyAsync(c => c.State != CopyState.Available));
        Assert.False(await db.Users.AnyAsync());
        Assert.False(await db.WishlistItems.AnyAsync());
    }

    [Fact]
    public async Task SeedAsync_WithPeople_OpensThisMonthsRoundAndClosesLastMonthsWithAnOrderedWinner()
    {
        await using var db = factory.CreateEmptyDatabase("seed_voting");
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
        var midNovember = new DateTimeOffset(2026, 11, 16, 10, 0, 0, TimeSpan.FromHours(2));

        await DemoSeeder.SeedAsync(db, new FakeTimeProvider(midNovember.ToUniversalTime()), withPeople: true, CancellationToken.None);

        var rounds = await db.VotingRounds.OrderBy(r => r.Month)
            .Select(r => new { r.Month, r.ClosedAt, Winner = r.WinnerItem == null ? null : new { r.WinnerItem.Title, r.WinnerItem.Status } })
            .ToListAsync();
        Assert.Equal([new DateOnly(2026, 10, 1), new DateOnly(2026, 11, 1)], rounds.Select(r => r.Month));
        // Closed when November began in Vilnius (UTC+2).
        Assert.Equal(new DateTimeOffset(2026, 10, 31, 22, 0, 0, TimeSpan.Zero), rounds[0].ClosedAt);
        Assert.Equal(("Atomic Habits", WishlistStatus.Ordered), (rounds[0].Winner!.Title, rounds[0].Winner!.Status));
        Assert.Null(rounds[1].ClosedAt);
    }

    [Fact]
    public async Task SeedDemoAsync_MakesTheAccountAdminWithActivityThatStillLetsItReserveAndBorrow()
    {
        await using var db = await CatalogOnlyDatabaseAsync("seed_demo");
        var now = new DateTimeOffset(2026, 11, 30, 10, 0, 0, TimeSpan.Zero);
        var account = await AddSignedInAccountAsync(db, now);

        await DemoSeeder.SeedDemoAsync(db, new FakeTimeProvider(now), "Demo.Admin@Stud.Viko.lt", CancellationToken.None);

        db.ChangeTracker.Clear();
        Assert.Equal(UserRole.Admin, (await db.Users.SingleAsync(u => u.Id == account.Id)).Role);
        Assert.Equal(
            ["dev-librarian-1", "dev-student-1", "dev-student-2", "dev-student-3"],
            await db.Users.Where(u => u.ExternalId.StartsWith("dev-")).OrderBy(u => u.ExternalId).Select(u => u.ExternalId).ToListAsync());

        var active = await db.Loans.Where(l => l.UserId == account.Id && l.Status == LoanStatus.Active).ToListAsync();
        var dueSoon = Assert.Single(active);
        Assert.InRange(dueSoon.DueAt, now, now.AddDays(3));
        Assert.Equal(1, await db.Loans.CountAsync(l => l.UserId == account.Id && l.Status == LoanStatus.ReturnPending));
        var reservations = await db.Reservations.CountAsync(r => r.UserId == account.Id && r.Status == ReservationStatus.Active);
        var queuePlaces = await db.QueueEntries.CountAsync(q => q.UserId == account.Id);
        Assert.Equal((1, 1), (reservations, queuePlaces));
        // Room for the reservation and the borrow the video makes live.
        Assert.True(active.Count + reservations + queuePlaces <= 5 - 2);
        Assert.Equal(1, await db.BookSuggestions.CountAsync(s => s.UserId == account.Id));
    }

    [Fact]
    public async Task SeedDemoAsync_FillsTheReadingChartsForTheLastTwelveMonthsAndLastYear()
    {
        await using var db = await CatalogOnlyDatabaseAsync("seed_demo_history");
        var now = new DateTimeOffset(2026, 11, 30, 10, 0, 0, TimeSpan.Zero);
        var account = await AddSignedInAccountAsync(db, now);

        await DemoSeeder.SeedDemoAsync(db, new FakeTimeProvider(now), account.Email, CancellationToken.None);

        var reads = await db.Loans.Where(l => l.UserId == account.Id && l.Status == LoanStatus.Closed)
            .Select(l => new { ReturnedAt = l.ReturnedAt!.Value, Category = l.Copy.Book.Category.NameEn }).ToListAsync();
        Assert.All(reads, r => Assert.True(r.ReturnedAt < now));
        Assert.True(reads.Count(r => r.ReturnedAt > now.AddYears(-1)) >= 8);
        Assert.Contains(reads, r => r.ReturnedAt.Year == 2025);
        Assert.True(reads.Select(r => r.Category).Distinct().Count() >= 4);
        var dashboard = await new DashboardService(db, new FakeTimeProvider(now), factory.Services.GetRequiredService<IOptions<LibraryOptions>>())
            .GetAsync(account.Id, isStaff: true, CancellationToken.None);
        Assert.Equal((1, 1, 0), (dashboard.BorrowedCount, dashboard.DueSoonCount, dashboard.OverdueCount));
        Assert.True(dashboard.ReadThisYear > 0 && dashboard.ReadLastYearToDate > 0);
        Assert.True(dashboard.BooksPerMonth.Count(m => m.Count > 0) >= 6);
        Assert.Equal(5, dashboard.TopCategories.Count);
        Assert.True(dashboard.Library is { ActiveLoans: > 0, Overdue: > 0, PendingReturns: > 0, ReservationsWaiting: > 0 });
        // Every copy in the history is back on the shelf (or held by the current activity), never double-booked.
        Assert.False(await db.Loans.Where(l => l.Status == LoanStatus.Closed).GroupBy(l => l.CopyId).AnyAsync(g => g.Count() > 1));
    }

    [Fact]
    public async Task SeedDemoAsync_LeavesTitlesWithEveryCopyOnTheShelf()
    {
        await using var db = await CatalogOnlyDatabaseAsync("seed_demo_available");
        var now = new DateTimeOffset(2026, 11, 30, 10, 0, 0, TimeSpan.Zero);
        var account = await AddSignedInAccountAsync(db, now);

        await DemoSeeder.SeedDemoAsync(db, new FakeTimeProvider(now), account.Email, CancellationToken.None);

        Assert.True(await db.Books.AnyAsync(b => b.Copies.Any() && b.Copies.All(c => c.State == CopyState.Available)));
    }

    [Fact]
    public async Task SeedDemoAsync_RefusesASecondRunAndAnUnknownAccount()
    {
        await using var db = await CatalogOnlyDatabaseAsync("seed_demo_twice");
        var now = new DateTimeOffset(2026, 11, 30, 10, 0, 0, TimeSpan.Zero);
        var account = await AddSignedInAccountAsync(db, now);
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            DemoSeeder.SeedDemoAsync(db, new FakeTimeProvider(now), "nobody@stud.viko.lt", CancellationToken.None));
        Assert.False(await db.Loans.AnyAsync());

        await DemoSeeder.SeedDemoAsync(db, new FakeTimeProvider(now), account.Email, CancellationToken.None);
        var loans = await db.Loans.CountAsync();
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            DemoSeeder.SeedDemoAsync(db, new FakeTimeProvider(now), account.Email, CancellationToken.None));

        Assert.Equal(loans, await db.Loans.CountAsync());
    }

    [Fact]
    public async Task SeedDemoAsync_UsesThisMonthsRoundTheAppAlreadyOpened()
    {
        await using var db = await CatalogOnlyDatabaseAsync("seed_demo_round");
        var now = new DateTimeOffset(2026, 11, 30, 10, 0, 0, TimeSpan.Zero);
        var account = await AddSignedInAccountAsync(db, now);
        // On live the app starts before seed-demo runs, and its voting job opens the round for the month.
        db.VotingRounds.Add(new VotingRound { Month = new DateOnly(2026, 11, 1) });
        await db.SaveChangesAsync();

        await DemoSeeder.SeedDemoAsync(db, new FakeTimeProvider(now), account.Email, CancellationToken.None);

        db.ChangeTracker.Clear();
        var round = await db.VotingRounds.SingleAsync(r => r.Month == new DateOnly(2026, 11, 1));
        Assert.Equal(4, await db.Votes.CountAsync(v => v.RoundId == round.Id));
    }

    private async Task<LibraryDbContext> CatalogOnlyDatabaseAsync(string name)
    {
        var db = factory.CreateEmptyDatabase(name);
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
        await DemoSeeder.SeedAsync(db, TimeProvider.System, withPeople: false, CancellationToken.None);
        return db;
    }

    // As the first sign-in creates it: a reader.
    private static async Task<User> AddSignedInAccountAsync(LibraryDbContext db, DateTimeOffset now)
    {
        var account = new User
        {
            ExternalId = Guid.NewGuid().ToString(),
            Email = "demo.admin@stud.viko.lt",
            DisplayName = "Demo Admin",
            CreatedAt = now,
        };
        db.Add(account);
        await db.SaveChangesAsync();
        return account;
    }
}
