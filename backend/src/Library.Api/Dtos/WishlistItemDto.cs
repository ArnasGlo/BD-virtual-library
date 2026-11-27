using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// The staff view of an item. Votes are in the open round; CanDelete is false once anyone ever voted for it.
public record WishlistItemDto(
    int Id,
    string Title,
    string Author,
    string? Isbn,
    string? Note,
    WishlistStatus Status,
    DateTimeOffset CreatedAt,
    string? CoverUrl,
    int Votes,
    bool CanDelete,
    int? BookId,
    string? BookTitle);
