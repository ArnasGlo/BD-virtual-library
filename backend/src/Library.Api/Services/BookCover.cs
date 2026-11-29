using System.Security.Cryptography;

namespace Library.Api.Services;

public static class BookCover
{
    // Served by BooksController. The hash changes with the image, so browsers may cache it for long and still load
    // a replaced cover at once.
    public static string Url(int bookId, byte[] image) =>
        $"/api/books/{bookId}/cover?v={Convert.ToHexStringLower(SHA256.HashData(image))[..8]}";
}
