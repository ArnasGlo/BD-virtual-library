using Library.Api.Data;
using Library.Api.Data.Models;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Time.Testing;

namespace Library.Api.Tests;

// Rounds follow the calendar month, so these tests move the clock across month ends.
public class VotingApiFactory : LibraryApiFactory
{
    // Mid-November in Vilnius (UTC+2 in winter).
    public static readonly DateTimeOffset MidNovember = new(2026, 11, 16, 10, 0, 0, TimeSpan.FromHours(2));

    public FakeTimeProvider Clock { get; private set; } = new(MidNovember.ToUniversalTime());

    // A fake clock can't go back in time, so each test starts a fresh one.
    public void StartClockAt(DateTimeOffset now) => Clock = new FakeTimeProvider(now.ToUniversalTime());

    // Mid-November, no wishlist items, one open November round. A round covers every item, so each test needs this.
    public async Task ResetVotingAsync()
    {
        StartClockAt(MidNovember);
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await db.Votes.ExecuteDeleteAsync();
        await db.VotingRounds.ExecuteDeleteAsync();
        await db.BookSuggestions.ExecuteUpdateAsync(s => s.SetProperty(b => b.WishlistItemId, (int?)null));
        await db.WishlistItems.ExecuteDeleteAsync();
        db.VotingRounds.Add(new VotingRound { Month = new DateOnly(2026, 11, 1) });
        await db.SaveChangesAsync();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        // Transient, so every request reads the current test's clock.
        builder.ConfigureTestServices(services => services.AddTransient<TimeProvider>(_ => Clock));
    }
}

// Own database: a round covers every wishlist item, so these tests clear the voting tables before each run.
[CollectionDefinition(Name)]
public class VotingCollection : ICollectionFixture<VotingApiFactory>
{
    public const string Name = "Voting";
}
