using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Time.Testing;

namespace Library.Api.Tests;

// Reservation rules depend on the date (pickup deadline, overdue loans), so these tests control the clock.
public class ReservationApiFactory : LibraryApiFactory
{
    // 10:00 in Vilnius. Stored in UTC: the fake clock returns exactly what it's given, and Postgres only accepts UTC.
    public static readonly DateTimeOffset MondayMorning = new DateTimeOffset(2026, 11, 16, 10, 0, 0, TimeSpan.FromHours(2)).ToUniversalTime();

    // A fake clock can't go back in time, so each test gets a fresh one instead of rewinding a shared one.
    public FakeTimeProvider Clock { get; private set; } = new(MondayMorning);

    public void ResetClock() => Clock = new FakeTimeProvider(MondayMorning);

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        // Transient, so every request reads the current test's clock (a singleton would keep the first one).
        builder.ConfigureTestServices(services => services.AddTransient<TimeProvider>(_ => Clock));
    }
}

// Own database: these tests change copy states, which the catalog and seed tests count.
[CollectionDefinition(Name)]
public class ReservationsCollection : ICollectionFixture<ReservationApiFactory>
{
    public const string Name = "Reservations";
}
