using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// A row on the borrower's own list. IsOverdue and CanExtend come from the backend, so the page shows the button
// exactly when the extend endpoint would accept it.
public record MyLoanDto(
    int Id,
    int BookId,
    string Title,
    string CoverUrl,
    int BranchId,
    string BranchNameLt,
    string BranchNameEn,
    DateTimeOffset DueAt,
    LoanStatus Status,
    bool IsOverdue,
    int ExtensionsLeft,
    bool CanExtend);
