using System.Net;
using System.Net.Http.Json;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Library.Api.Tests;

// Shared by the reservation and loan tests, which run against the same database.
public static class TestData
{
    // A new book with Available copies at two new branches, so no other test touches its counts.
    public static async Task<TestBook> AddBookAsync(LibraryApiFactory factory, int copiesAtNorth = 0, int copiesAtSouth = 0)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var tag = Guid.NewGuid().ToString("N")[..8];

        var north = new Branch { NameLt = $"Šiaurės {tag}", NameEn = $"North {tag}", Address = "Šiaurės g. 1" };
        var south = new Branch { NameLt = $"Pietų {tag}", NameEn = $"South {tag}", Address = "Pietų g. 1" };
        var book = new Book
        {
            Title = $"Knyga {tag}",
            Author = "Autorius",
            Language = BookLanguage.Lt,
            CoverUrl = "https://example.com/cover.jpg",
            Category = await db.Categories.FirstAsync(),
        };
        var northCopies = Enumerable.Range(0, copiesAtNorth).Select(_ => NewCopy(book, north)).ToList();
        var southCopies = Enumerable.Range(0, copiesAtSouth).Select(_ => NewCopy(book, south)).ToList();
        db.AddRange(north, south, book);
        db.Copies.AddRange(northCopies);
        db.Copies.AddRange(southCopies);
        await db.SaveChangesAsync();

        return new TestBook(book.Id, north.Id, south.Id, [.. northCopies.Select(c => c.Code)], [.. southCopies.Select(c => c.Code)]);
    }

    public static async Task AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status, string messageKey)
    {
        Assert.Equal(status, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal(messageKey, problem!.Detail);
    }

    private static Copy NewCopy(Book book, Branch branch) => new() { Code = CopyCode.NewCode(), Book = book, Branch = branch };
}

// Copies are listed in id order, the order reservations pick them in.
public sealed record TestBook(int BookId, int North, int South, IReadOnlyList<string> NorthCodes, IReadOnlyList<string> SouthCodes);
