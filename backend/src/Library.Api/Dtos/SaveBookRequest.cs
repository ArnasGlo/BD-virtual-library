using System.ComponentModel.DataAnnotations;
using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// Sent as a form together with an optional cover file, so a book is never saved without a cover. Used for both
// adding and editing. Cover source, first that applies: the file, CoverFromIsbn, CoverUrl, else (edit) the current one.
public class SaveBookRequest
{
    [Required]
    [MaxLength(300)]
    public string Title { get; set; } = "";

    [Required]
    [MaxLength(300)]
    public string Author { get; set; } = "";

    [RegularExpression(IsbnFormat.Pattern)]
    public string? Isbn { get; set; }

    [Range(1000, 2100)]
    public int? Year { get; set; }

    [Required]
    public BookLanguage? Language { get; set; }

    [Required]
    public int? CategoryId { get; set; }

    [MaxLength(2000)]
    public string? Description { get; set; }

    [MaxLength(500)]
    public string? CoverUrl { get; set; }

    // Download the cover from Google Books by the ISBN, the way wishlist items get theirs.
    public bool CoverFromIsbn { get; set; }
}
