using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// BookId is set once the bought book is in the catalog (InLibrary).
public record VotingWinnerDto(DateOnly Month, int ItemId, string Title, string Author, WishlistStatus Status, int? BookId, string? CoverUrl);
