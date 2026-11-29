namespace Library.Api.Dtos;

public record VotingItemDto(int Id, string Title, string Author, DateTimeOffset CreatedAt, int Votes, string? CoverUrl);
