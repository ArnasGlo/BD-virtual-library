using System.Collections.Concurrent;
using System.Net;
using System.Text;
using System.Text.Json;
using System.Web;

namespace Library.Api.Tests;

// Stands in for Google Books in every test, so no test depends on the network or on what Google returns today.
public class GoogleBooksFake
{
    public static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3];
    public static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 4, 5, 6];

    private readonly ConcurrentDictionary<string, string> _volumes = new();
    private readonly ConcurrentDictionary<string, byte[]> _images = new();
    private readonly ConcurrentQueue<FakeRequest> _requests = new();

    public bool IsDown { get; set; }

    public IEnumerable<FakeRequest> Requests => _requests;

    // A random ISBN-13, so tests sharing the fake never see each other's books.
    public static string NewIsbn() => $"978{Random.Shared.NextInt64(1_000_000_000, 9_999_999_999)}";

    // Google answers like it does: an http cover link. The image (if any) is served only over https.
    public void AddBook(string isbn, byte[]? cover = null, string? thumbnail = null, string title = "Project Hail Mary")
    {
        thumbnail ??= $"http://books.google.com/books/content?id={isbn}&printsec=frontcover&img=1&zoom=1";
        _volumes[isbn] = JsonSerializer.Serialize(new
        {
            totalItems = 1,
            items = new[]
            {
                new { volumeInfo = new { title, authors = new[] { "Andy Weir", "Kitas Autorius" }, publishedDate = "2021-05-04", imageLinks = new { thumbnail } } },
            },
        });
        if (cover is not null)
        {
            _images[new UriBuilder(thumbnail) { Scheme = Uri.UriSchemeHttps, Port = -1 }.Uri.ToString()] = cover;
        }
    }

    public int CoverDownloads(string isbn) => _requests.Count(r => r.Uri.Host == "books.google.com" && r.Uri.Query.Contains(isbn));

    public HttpMessageHandler CreateHandler() => new Handler(this);

    public sealed record FakeRequest(Uri Uri, string? ApiKey);

    private sealed class Handler(GoogleBooksFake fake) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var uri = request.RequestUri!;
            fake._requests.Enqueue(new FakeRequest(uri, request.Headers.TryGetValues("X-Goog-Api-Key", out var key) ? key.Single() : null));
            if (fake.IsDown)
            {
                throw new HttpRequestException("Google Books is down (fake).");
            }

            if (uri.Host == "www.googleapis.com")
            {
                var isbn = HttpUtility.ParseQueryString(uri.Query)["q"]!["isbn:".Length..];
                var json = fake._volumes.GetValueOrDefault(isbn, """{"totalItems":0}""");
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(json, Encoding.UTF8, "application/json") });
            }

            return Task.FromResult(fake._images.TryGetValue(uri.ToString(), out var image)
                ? new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent(image) }
                : new HttpResponseMessage(HttpStatusCode.NotFound));
        }
    }
}
