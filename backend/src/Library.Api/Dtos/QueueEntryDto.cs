namespace Library.Api.Dtos;

// Position 1 is next in line for a copy at that branch.
public record QueueEntryDto(int Id, int BookId, string Title, string CoverUrl, int BranchId, string BranchNameLt, string BranchNameEn, int Position);
