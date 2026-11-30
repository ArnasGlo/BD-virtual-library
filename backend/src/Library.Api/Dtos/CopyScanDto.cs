using Library.Api.Data.Models;

namespace Library.Api.Dtos;

public record CopyScanDto(
    int BookId, string Title, string Author, string CoverUrl, int BranchId, string BranchNameLt, string BranchNameEn, CopyState State, CopyAction Action);
