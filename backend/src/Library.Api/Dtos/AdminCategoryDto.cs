namespace Library.Api.Dtos;

// A category can be deleted only when BookCount is 0.
public record AdminCategoryDto(int Id, string NameLt, string NameEn, int BookCount);
