namespace Library.Api.Data.Models;

public class WishlistItem
{
    public int Id { get; set; }
    public required string Title { get; set; }
    public required string Author { get; set; }
    public string? Isbn { get; set; }
    public string? Note { get; set; }
    public WishlistStatus Status { get; set; } = WishlistStatus.Proposed;
    public DateTimeOffset CreatedAt { get; set; }

    // Set when the bought book is in the catalog, so voters can be sent to it.
    public int? BookId { get; set; }
    public Book? Book { get; set; }
}
