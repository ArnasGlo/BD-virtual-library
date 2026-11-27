using System.Net.Http.Json;
using System.Text.Json;
using Library.Api.Dtos;
using Microsoft.Extensions.Options;

namespace Library.Api.Services;

// Google Books volumes search by ISBN (https://developers.google.com/books/docs/v1/using).
public class GoogleBooksClient(HttpClient http, IOptions<GoogleBooksOptions> options, ILogger<GoogleBooksClient> logger)
    : IGoogleBooksClient
{
    public const string BaseAddress = "https://www.googleapis.com/books/v1/";
    public const int MaxCoverBytes = 2 * 1024 * 1024;

    // The only hosts a cover is downloaded from, so an odd answer can never make the server fetch another address.
    private static readonly string[] _coverHosts = ["books.google.com", "books.googleusercontent.com"];

    public async Task<Result<BookLookupDto>> LookupAsync(string isbn, CancellationToken ct)
    {
        VolumeInfo? volume;
        try
        {
            volume = await FindVolumeAsync(isbn, ct);
        }
        catch (Exception e) when (IsGoogleFailure(e, ct))
        {
            logger.LogWarning(e, "Google Books lookup failed for ISBN {Isbn}", isbn);
            return new ServiceError(ErrorKind.Unavailable, MessageKeys.GoogleBooksUnavailable);
        }

        if (string.IsNullOrWhiteSpace(volume?.Title))
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.IsbnNotFound);
        }

        var year = volume.PublishedDate is [var a, var b, var c, var d, ..] && int.TryParse($"{a}{b}{c}{d}", out var y) ? y : (int?)null;
        return new BookLookupDto(volume.Title, string.Join(", ", volume.Authors ?? []), year, CoverUrl(volume.ImageLinks)?.ToString());
    }

    public async Task<CoverImageDto?> DownloadCoverAsync(string isbn, CancellationToken ct)
    {
        try
        {
            var url = CoverUrl((await FindVolumeAsync(isbn, ct))?.ImageLinks);
            if (url is null)
            {
                return null;
            }

            using var response = await http.GetAsync(url, HttpCompletionOption.ResponseHeadersRead, ct);
            if (!response.IsSuccessStatusCode || response.Content.Headers.ContentLength > MaxCoverBytes)
            {
                return null;
            }

            await using var stream = await response.Content.ReadAsStreamAsync(ct);
            var content = await ReadAtMostAsync(stream, MaxCoverBytes, ct);
            // The type comes from the file's first bytes, not from what the response claims it is.
            var contentType = content is null ? null : ImageType(content);
            return contentType is null ? null : new CoverImageDto(content!, contentType);
        }
        catch (Exception e) when (IsGoogleFailure(e, ct))
        {
            // A missing cover never stops staff from saving; the placeholder is shown instead.
            logger.LogWarning(e, "Google Books cover download failed for ISBN {Isbn}", isbn);
            return null;
        }
    }

    // Google sends http links; they are upgraded to https and followed only to Google's image hosts.
    public static Uri? CoverUrl(ImageLinks? links)
    {
        if (!Uri.TryCreate(links?.Thumbnail ?? links?.SmallThumbnail, UriKind.Absolute, out var uri))
        {
            return null;
        }

        var https = new UriBuilder(uri) { Scheme = Uri.UriSchemeHttps, Port = -1 }.Uri;
        return _coverHosts.Contains(https.Host) ? https : null;
    }

    // JPEG, PNG and WebP by their file signatures; anything else is refused.
    public static string? ImageType(ReadOnlySpan<byte> content) => content switch
    {
        [0xFF, 0xD8, 0xFF, ..] => "image/jpeg",
        [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, ..] => "image/png",
        [0x52, 0x49, 0x46, 0x46, _, _, _, _, 0x57, 0x45, 0x42, 0x50, ..] => "image/webp",
        _ => null,
    };

    private async Task<VolumeInfo?> FindVolumeAsync(string isbn, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"volumes?q=isbn:{isbn}");
        // In a header, not the query string, so the key never appears in logged URLs.
        if (!string.IsNullOrEmpty(options.Value.ApiKey))
        {
            request.Headers.Add("X-Goog-Api-Key", options.Value.ApiKey);
        }

        using var response = await http.SendAsync(request, ct);
        response.EnsureSuccessStatusCode();
        var result = await response.Content.ReadFromJsonAsync<VolumesResponse>(ct);
        return result?.Items?.FirstOrDefault()?.VolumeInfo;
    }

    // Stops reading past the limit, so a huge or endless response can't fill the memory. Null when too big.
    private static async Task<byte[]?> ReadAtMostAsync(Stream stream, int limit, CancellationToken ct)
    {
        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        int read;
        while ((read = await stream.ReadAsync(chunk, ct)) > 0)
        {
            buffer.Write(chunk, 0, read);
            if (buffer.Length > limit)
            {
                return null;
            }
        }

        return buffer.ToArray();
    }

    // Network errors, timeouts (a TaskCanceledException not caused by our own token) and broken JSON.
    private static bool IsGoogleFailure(Exception e, CancellationToken ct) =>
        e is HttpRequestException or JsonException || (e is OperationCanceledException && !ct.IsCancellationRequested);

    public sealed record ImageLinks(string? SmallThumbnail, string? Thumbnail);

    private sealed record VolumesResponse(List<Volume>? Items);

    private sealed record Volume(VolumeInfo? VolumeInfo);

    private sealed record VolumeInfo(string? Title, List<string>? Authors, string? PublishedDate, ImageLinks? ImageLinks);
}
