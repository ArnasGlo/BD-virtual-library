using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// Branches lists only the branches that hold copies of the book.
public record BookDetailsDto(
    int Id,
    string Title,
    string Author,
    string? Isbn,
    int? Year,
    BookLanguage Language,
    string? Description,
    string CoverUrl,
    CategoryDto Category,
    List<BranchCopiesDto> Branches);
