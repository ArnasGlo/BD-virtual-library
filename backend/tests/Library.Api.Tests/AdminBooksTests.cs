using System.Net;
using System.Net.Http.Json;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Library.Api.Tests;

[Collection(ReservationsCollection.Name)]
public class AdminBooksTests(ReservationApiFactory factory)
{
    [Theory]
    [InlineData("dev-librarian-1")]
    [InlineData("dev-admin-1")]
    public async Task Copies_AsStaff_ListsEveryCopyByBranchThenCode(string staff)
    {
        var book = await TestData.AddBookAsync(factory, copiesAtNorth: 3, copiesAtSouth: 1);
        await SetStateAsync(book.NorthCodes[1], CopyState.Borrowed);
        await SetStateAsync(book.NorthCodes[2], CopyState.Lost);

        var response = await factory.CreateClientAs(staff).GetAsync($"/api/admin/books/{book.BookId}/copies");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = (await response.Content.ReadFromJsonAsync<BookCopiesDto>(LibraryApiFactory.Json))!;
        Assert.Equal(book.BookId, result.BookId);
        Assert.StartsWith("Knyga ", result.Title);
        // "Pietų" sorts before "Šiaurės" in Lithuanian. Lost copies are listed too, so they can be marked found.
        var states = new Dictionary<string, CopyState>
        {
            [book.NorthCodes[0]] = CopyState.Available,
            [book.NorthCodes[1]] = CopyState.Borrowed,
            [book.NorthCodes[2]] = CopyState.Lost,
        };
        Assert.Equal(
            [
                (book.South, book.SouthCodes[0], CopyState.Available),
                .. book.NorthCodes.Order(StringComparer.Ordinal).Select(code => (book.North, code, states[code])),
            ],
            result.Copies.Select(c => (c.BranchId, c.Code, c.State)));
        Assert.StartsWith("Pietų", result.Copies[0].BranchNameLt);
    }

    [Fact]
    public async Task Copies_OfUnknownBook_Returns404()
    {
        var response = await factory.CreateClientAs("dev-librarian-1").GetAsync("/api/admin/books/999999/copies");

        await TestData.AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.BookNotFound);
    }

    [Fact]
    public async Task Copies_AsReader_Returns403()
    {
        var response = await factory.CreateClientAs($"test-{Guid.NewGuid()}").GetAsync("/api/admin/books/1/copies");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Copies_WhenAnonymous_Returns401()
    {
        var response = await factory.CreateClient().GetAsync("/api/admin/books/1/copies");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private async Task SetStateAsync(string code, CopyState state)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await db.Copies.Where(c => c.Code == code).ExecuteUpdateAsync(s => s.SetProperty(c => c.State, state));
    }
}
