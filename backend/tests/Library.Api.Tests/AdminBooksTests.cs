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
    public async Task Copies_AsStaff_ListsCopiesOnTheShelfByBranchThenCode(string staff)
    {
        var book = await TestData.AddBookAsync(factory, copiesAtNorth: 3, copiesAtSouth: 1);
        await SetStateAsync(book.NorthCodes[1], CopyState.Borrowed);
        await SetStateAsync(book.NorthCodes[2], CopyState.Lost);

        var response = await factory.CreateClientAs(staff).GetAsync($"/api/admin/books/{book.BookId}/copies");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = (await response.Content.ReadFromJsonAsync<BookCopiesDto>(LibraryApiFactory.Json))!;
        Assert.Equal(book.BookId, result.BookId);
        Assert.StartsWith("Knyga ", result.Title);
        // "Pietų" sorts before "Šiaurės" in Lithuanian. The borrowed copy keeps its label; the Lost one gets none.
        Assert.Equal(
            [
                (book.South, book.SouthCodes[0], CopyState.Available),
                .. book.NorthCodes.Take(2).Order(StringComparer.Ordinal).Select(code =>
                    (book.North, code, code == book.NorthCodes[1] ? CopyState.Borrowed : CopyState.Available)),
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
