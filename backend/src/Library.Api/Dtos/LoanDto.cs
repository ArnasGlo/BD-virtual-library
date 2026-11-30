using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// BranchNameLt is the copy's home branch: where the book goes back to.
public record LoanDto(
    int Id,
    int BookId,
    string Title,
    string CoverUrl,
    int BranchId,
    string BranchNameLt,
    string BranchNameEn,
    DateTimeOffset BorrowedAt,
    DateTimeOffset DueAt,
    int ExtensionCount,
    DateTimeOffset? ReturnedAt,
    LoanStatus Status);
