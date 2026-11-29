using System.ComponentModel.DataAnnotations;

namespace Library.Api.Dtos;

// Used for both adding and editing an item: the fields are the same.
public class SaveWishlistItemRequest
{
    [Required]
    [MaxLength(300)]
    public string Title { get; set; } = "";

    [Required]
    [MaxLength(300)]
    public string Author { get; set; } = "";

    [RegularExpression(IsbnFormat.Pattern)]
    public string? Isbn { get; set; }

    [MaxLength(1000)]
    public string? Note { get; set; }
}
