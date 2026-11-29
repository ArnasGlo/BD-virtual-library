using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Data.Seed;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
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
        Assert.Equal(99, await db.Books.CountAsync());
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

        Assert.Equal(99, await db.Books.CountAsync());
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
        Assert.Equal(99, await db.Books.CountAsync());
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
}
