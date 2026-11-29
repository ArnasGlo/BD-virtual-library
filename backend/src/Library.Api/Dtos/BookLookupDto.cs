namespace Library.Api.Dtos;

// CoverUrl is Google's image link, only for previewing in the form; the server downloads the cover itself on save.
public record BookLookupDto(string Title, string Author, int? Year, string? CoverUrl);
