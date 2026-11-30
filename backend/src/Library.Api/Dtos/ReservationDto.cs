namespace Library.Api.Dtos;

// CopyCodeTail is the last 4 characters of the reserved copy's code: enough to find it on the shelf, too little to
// borrow it from home by typing the code in.
public record ReservationDto(
    int Id, int BookId, string Title, string CoverUrl, int BranchId, string BranchNameLt, string BranchNameEn, DateTimeOffset ExpiresAt, string CopyCodeTail);
