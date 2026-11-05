using Library.Api.Data.Models;

namespace Library.Api.Dtos;

public record BookListItemDto(int Id, string Title, string Author, string CoverUrl, BookLanguage Language, int CategoryId, int FreeCopies);
