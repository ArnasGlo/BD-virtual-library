namespace Library.Api.Data.Models;

public class Book
{
    public int Id { get; set; }
    public required string Title { get; set; }
    public required string Author { get; set; }
    public string? Isbn { get; set; }
    public int? Year { get; set; }
    public BookLanguage Language { get; set; }
    public string? Description { get; set; }
    // An outside link (Open Library), or the link to CoverImage when staff stored one (BookCover.Url).
    public required string CoverUrl { get; set; }
    public byte[]? CoverImage { get; set; }
    public string? CoverContentType { get; set; }

    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;

    public List<Copy> Copies { get; set; } = [];
}
