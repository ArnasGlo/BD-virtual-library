namespace Library.Api.Dtos;

public record ReservationDto(
    int Id, int BookId, string Title, string CoverUrl, int BranchId, string BranchNameLt, DateTimeOffset ExpiresAt);
