using Library.Api.Services;

namespace Library.Api.Jobs;

// Ends pickup windows that ran out and hands the copies on, and marks copies whose loan is past due as Overdue.
// Runs once at startup, because the free App Service plan sleeps when idle and misses ticks, then every 10 minutes
// while the app is awake.
public class ReservationSweepJob(IServiceScopeFactory scopes, ILogger<ReservationSweepJob> logger) : BackgroundService
{
    private static readonly TimeSpan _interval = TimeSpan.FromMinutes(10);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(_interval);
        do
        {
            await SweepAsync(stoppingToken);
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task SweepAsync(CancellationToken ct)
    {
        try
        {
            // A new scope per run: the DbContext is scoped and must not live as long as the app.
            using var scope = scopes.CreateScope();
            var expired = await scope.ServiceProvider.GetRequiredService<IReservationService>().ExpireAndPromoteAsync(ct);
            var overdue = await scope.ServiceProvider.GetRequiredService<ILoanService>().MarkOverdueAsync(ct);
            if (expired > 0 || overdue > 0)
            {
                logger.LogInformation("Sweep expired {Expired} reservations, marked {Overdue} copies overdue", expired, overdue);
            }
        }
        catch (Exception e) when (e is not OperationCanceledException)
        {
            // Logged, not thrown: an unhandled exception would stop the whole app, and the next run retries anyway.
            logger.LogError(e, "Reservation sweep failed");
        }
    }
}
