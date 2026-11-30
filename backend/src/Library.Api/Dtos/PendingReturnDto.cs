namespace Library.Api.Dtos;

// Staff only, so the full copy code is fine here: librarians match it against the label.
public record PendingReturnDto(
    int LoanId, string Code, int BookId, string Title, string ReaderName, string BranchNameLt, string BranchNameEn, DateTimeOffset ReturnedAt, bool IsMismatch);
