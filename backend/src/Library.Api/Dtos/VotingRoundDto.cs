namespace Library.Api.Dtos;

// IsOpen is false between month end and the job closing the round: votes are refused then.
public record VotingRoundDto(DateOnly Month, bool IsOpen, int? MyVoteItemId, IReadOnlyList<VotingItemDto> Items);
