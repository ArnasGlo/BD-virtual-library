namespace Library.Api.Data.Models;

public class BookSuggestion
{
    public int Id { get; set; }
    public required string Title { get; set; }
    public string? Author { get; set; }
    public string? LinkOrIsbn { get; set; }
    public string? Note { get; set; }
    public SuggestionStatus Status { get; set; } = SuggestionStatus.New;
    public DateTimeOffset CreatedAt { get; set; }

    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public int? WishlistItemId { get; set; }
    public WishlistItem? WishlistItem { get; set; }
}
