using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IGoogleBooksClient
{
    // For filling a form: title, authors, year and a cover link to preview.
    Task<Result<BookLookupDto>> LookupAsync(string isbn, CancellationToken ct);

    // The cover to store, or null when Google has none, fails, or sends something that isn't a small image.
    Task<CoverImageDto?> DownloadCoverAsync(string isbn, CancellationToken ct);
}
