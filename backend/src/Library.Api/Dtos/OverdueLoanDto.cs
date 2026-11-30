namespace Library.Api.Dtos;

// Staff only, so the full copy code is fine here.
public record OverdueLoanDto(int LoanId, string Code, int BookId, string Title, string ReaderName, string BranchNameLt, string BranchNameEn, DateTimeOffset DueAt);
