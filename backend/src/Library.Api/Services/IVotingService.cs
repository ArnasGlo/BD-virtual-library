using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IVotingService
{
    Task<VotingRoundDto> GetCurrentAsync(Guid userId, CancellationToken ct);
    Task<Result> VoteAsync(Guid userId, int wishlistItemId, CancellationToken ct);
    Task<Result> WithdrawVoteAsync(Guid userId, CancellationToken ct);
    Task<IReadOnlyList<VotingWinnerDto>> GetWinnersAsync(CancellationToken ct);

    // Run by VotingRoundJob. Returns how many rounds it closed, for the log.
    Task<int> CloseDueRoundsAsync(CancellationToken ct);
}
