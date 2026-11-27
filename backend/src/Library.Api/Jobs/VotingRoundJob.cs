using Library.Api.Services;

namespace Library.Api.Jobs;

// Closes the voting round once its month has ended in Vilnius and opens the next one. Runs once at startup, because
// the free App Service plan sleeps when idle and may miss the month end, then every hour while the app is awake.
// Until it runs, votes for the ended month are refused, so a late close never changes the result.
public class VotingRoundJob(IServiceScopeFactory scopes, ILogger<VotingRoundJob> logger) : BackgroundService
{
    private static readonly TimeSpan _interval = TimeSpan.FromHours(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(_interval);
        do
        {
            await CloseRoundsAsync(stoppingToken);
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task CloseRoundsAsync(CancellationToken ct)
    {
        try
        {
            // A new scope per run: the DbContext is scoped and must not live as long as the app.
            using var scope = scopes.CreateScope();
            var closed = await scope.ServiceProvider.GetRequiredService<IVotingService>().CloseDueRoundsAsync(ct);
            if (closed > 0)
            {
                logger.LogInformation("Voting job closed {Count} rounds", closed);
            }
        }
        catch (Exception e) when (e is not OperationCanceledException)
        {
            // Logged, not thrown: an unhandled exception would stop the whole app, and the next run retries anyway.
            logger.LogError(e, "Voting job failed");
        }
    }
}
