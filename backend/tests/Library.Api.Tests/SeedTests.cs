using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Data.Seed;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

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

        await DevSeeder.SeedAsync(db, TimeProvider.System, CancellationToken.None);

        Assert.Equal(99, await db.Books.CountAsync());
        Assert.Equal(copiesBefore, await db.Copies.CountAsync());
    }
}
