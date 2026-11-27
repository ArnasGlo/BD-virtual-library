using System.ComponentModel.DataAnnotations;

namespace Library.Api.Dtos;

public class CreateSuggestionRequest
{
    [Required]
    [MaxLength(300)]
    public string Title { get; set; } = "";

    [MaxLength(300)]
    public string? Author { get; set; }

    // Free text: a shop or publisher link, or an ISBN, whatever the reader has.
    [MaxLength(500)]
    public string? LinkOrIsbn { get; set; }

    [MaxLength(1000)]
    public string? Note { get; set; }
}
