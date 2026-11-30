using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// Staff only: the full codes are what gets printed on the labels.
public record BookCopiesDto(int BookId, string Title, List<StaffCopyDto> Copies);

// CanDelete: never loaned or reserved, so deleting it loses no history.
public record StaffCopyDto(int Id, string Code, int BranchId, string BranchNameLt, string BranchNameEn, CopyState State, bool CanDelete);
