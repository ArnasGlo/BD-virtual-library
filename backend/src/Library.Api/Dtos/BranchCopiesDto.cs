namespace Library.Api.Dtos;

public record BranchCopiesDto(int BranchId, string NameLt, string NameEn, string Address, int FreeCopies, int TotalCopies);
