using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// The book form's data. CoverStored tells the form whether CoverUrl is an outside link it may show for editing.
public record AdminBookDto(
    int Id,
    string Title,
    string Author,
    string? Isbn,
    int? Year,
    BookLanguage Language,
    int CategoryId,
    string? Description,
    string CoverUrl,
    bool CoverStored,
    bool CanDelete);
