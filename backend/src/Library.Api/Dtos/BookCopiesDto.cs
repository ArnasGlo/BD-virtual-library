using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// Staff only: the full codes are what gets printed on the labels. Lost copies are left out.
public record BookCopiesDto(int BookId, string Title, List<StaffCopyDto> Copies);

public record StaffCopyDto(int Id, string Code, int BranchId, string BranchNameLt, CopyState State);
