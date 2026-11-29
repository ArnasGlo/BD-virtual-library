using System.Net;
using System.Net.Http.Json;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static Library.Api.Tests.TestData;

namespace Library.Api.Tests;

[Collection(ReservationsCollection.Name)]
public class CopyAdminTests
{
    private const string Librarian = "dev-librarian-1";

    private readonly ReservationApiFactory _factory;

    public CopyAdminTests(ReservationApiFactory factory)
    {
        _factory = factory;
        factory.ResetClock();
    }

    [Fact]
    public async Task Add_CreatesCopiesWithUniqueCodesAtTheBranch()
    {
        var book = await AddBookAsync(_factory);

        var response = await Staff().PostAsJsonAsync($"/api/admin/books/{book.BookId}/copies", new { BranchId = book.South, Count = 3 });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var added = (await response.Content.ReadFromJsonAsync<List<StaffCopyDto>>(LibraryApiFactory.Json))!;
        Assert.Equal(3, added.Select(c => c.Code).Distinct().Count());
        Assert.All(added, c => Assert.Equal((book.South, CopyState.Available, true), (c.BranchId, c.State, c.CanDelete)));
        // They are on the shelf at once: the catalog counts them as free.
        var details = await Staff().GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);
        Assert.Equal(3, Assert.Single(details!.Branches).FreeCopies);
    }

    [Fact]
    public async Task Add_WithAQueueAtTheBranch_ReservesTheNewCopiesForThoseWaiting()
    {
        // The only copy at North is on loan, so two readers queue there.
        var book = await AddBookAsync(_factory, copiesAtNorth: 1);
        Assert.Equal(HttpStatusCode.OK, (await NewReader().PostAsJsonAsync("/api/loans", new { Code = book.NorthCodes[0] })).StatusCode);
        var first = NewReader();
        var second = NewReader();
        Assert.Equal(HttpStatusCode.OK, (await first.PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.North })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await second.PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.North })).StatusCode);

        var response = await Staff().PostAsJsonAsync($"/api/admin/books/{book.BookId}/copies", new { BranchId = book.North, Count = 3 });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var added = (await response.Content.ReadFromJsonAsync<List<StaffCopyDto>>(LibraryApiFactory.Json))!;
        Assert.Equal([CopyState.Reserved, CopyState.Reserved, CopyState.Available], added.Select(c => c.State));
        // A reserved copy has history now, so it can no longer be deleted.
        Assert.Equal([false, false, true], added.Select(c => c.CanDelete));
        Assert.Single((await GetMineAsync(first)).Reservations);
        Assert.Single((await GetMineAsync(second)).Reservations);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(21)]
    public async Task Add_CountOutsideOneToTwenty_Returns400(int count)
    {
        var book = await AddBookAsync(_factory);

        var response = await Staff().PostAsJsonAsync($"/api/admin/books/{book.BookId}/copies", new { BranchId = book.South, Count = count });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Add_UnknownBranch_Returns404()
    {
        var book = await AddBookAsync(_factory);

        var response = await Staff().PostAsJsonAsync($"/api/admin/books/{book.BookId}/copies", new { BranchId = 999999, Count = 1 });

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.BranchNotFound);
    }

    [Fact]
    public async Task Add_UnknownBook_Returns404()
    {
        var book = await AddBookAsync(_factory);

        var response = await Staff().PostAsJsonAsync("/api/admin/books/999999/copies", new { BranchId = book.South, Count = 1 });

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.BookNotFound);
    }

    [Fact]
    public async Task Delete_CopyNeverUsed_RemovesIt()
    {
        var book = await AddBookAsync(_factory, copiesAtNorth: 1);
        var copy = await CopyAsync(book.NorthCodes[0]);

        var response = await Staff().DeleteAsync($"/api/admin/copies/{copy.Id}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty((await GetCopiesAsync(book.BookId)).Copies);
    }

    [Fact]
    public async Task Delete_CopyThatWasReserved_Returns409()
    {
        var book = await AddBookAsync(_factory, copiesAtNorth: 1);
        var reader = NewReader();
        Assert.Equal(HttpStatusCode.OK, (await reader.PostAsJsonAsync("/api/reservations", new { book.BookId, BranchId = book.North })).StatusCode);
        var copy = await CopyAsync(book.NorthCodes[0]);
        Assert.False(Assert.Single((await GetCopiesAsync(book.BookId)).Copies).CanDelete);

        var response = await Staff().DeleteAsync($"/api/admin/copies/{copy.Id}");

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.CopyInUse);
    }

    [Fact]
    public async Task Delete_CopyThatWasBorrowed_Returns409()
    {
        var book = await AddBookAsync(_factory, copiesAtNorth: 1);
        Assert.Equal(HttpStatusCode.OK, (await NewReader().PostAsJsonAsync("/api/loans", new { Code = book.NorthCodes[0] })).StatusCode);
        var copy = await CopyAsync(book.NorthCodes[0]);

        var response = await Staff().DeleteAsync($"/api/admin/copies/{copy.Id}");

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.CopyInUse);
    }

    [Fact]
    public async Task Found_WithNobodyWaiting_PutsItBackOnTheShelf()
    {
        var book = await AddBookAsync(_factory, copiesAtNorth: 1);
        var copy = await CopyAsync(book.NorthCodes[0]);
        await SetStateAsync(copy.Id, CopyState.Lost);

        var response = await Staff().PostAsync($"/api/admin/copies/{copy.Id}/found", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(CopyState.Available, (await CopyAsync(book.NorthCodes[0])).State);
    }

    [Fact]
    public async Task Found_WithAQueueAtItsBranch_ReservesItForTheFirstNotOverdue()
    {
        // North has two copies: one borrowed by someone who becomes overdue, one that gets lost.
        var book = await AddBookAsync(_factory, copiesAtNorth: 2);
        var other = await AddBookAsync(_factory, copiesAtNorth: 1);
        var lostCopy = await CopyAsync(book.NorthCodes[1]);
        await SetStateAsync(lostCopy.Id, CopyState.Lost);
        Assert.Equal(HttpStatusCode.OK, (await NewReader().PostAsJsonAsync("/api/loans", new { Code = book.NorthCodes[0] })).StatusCode);
        var overdue = NewReader();
        var next = NewReader();
        Assert.Equal(HttpStatusCode.OK, (await overdue.PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.North })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await next.PostAsJsonAsync("/api/queue", new { book.BookId, BranchId = book.North })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await overdue.PostAsJsonAsync("/api/loans", new { Code = other.NorthCodes[0] })).StatusCode);
        _factory.Clock.Advance(TimeSpan.FromDays(31));

        var response = await Staff().PostAsync($"/api/admin/copies/{lostCopy.Id}/found", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(CopyState.Reserved, (await CopyAsync(book.NorthCodes[1])).State);
        var reservation = Assert.Single((await GetMineAsync(next)).Reservations);
        Assert.Equal(book.BookId, reservation.BookId);
        // The overdue person was skipped and lost their place.
        var skipped = await GetMineAsync(overdue);
        Assert.Empty(skipped.Queue);
        Assert.Empty(skipped.Reservations);
    }

    [Fact]
    public async Task Found_CopyThatIsNotLost_Returns409()
    {
        var book = await AddBookAsync(_factory, copiesAtNorth: 1);
        var copy = await CopyAsync(book.NorthCodes[0]);

        var response = await Staff().PostAsync($"/api/admin/copies/{copy.Id}/found", null);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.CopyNotLost);
    }

    [Fact]
    public async Task Found_UnknownCopy_Returns404()
    {
        var response = await Staff().PostAsync("/api/admin/copies/999999/found", null);

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.CopyNotFound);
    }

    [Theory]
    [InlineData("POST", "/api/admin/books/1/copies")]
    [InlineData("DELETE", "/api/admin/copies/1")]
    [InlineData("POST", "/api/admin/copies/1/found")]
    public async Task CopyAdmin_AsReader_Returns403(string method, string path)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), path) { Content = JsonContent.Create(new { BranchId = 1, Count = 1 }) };

        var response = await NewReader().SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private HttpClient Staff() => _factory.CreateClientAs(Librarian);

    private HttpClient NewReader() => _factory.CreateClientAs($"test-{Guid.NewGuid()}");

    private async Task<BookCopiesDto> GetCopiesAsync(int bookId) =>
        (await Staff().GetFromJsonAsync<BookCopiesDto>($"/api/admin/books/{bookId}/copies", LibraryApiFactory.Json))!;

    private static async Task<MyReservationsDto> GetMineAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<MyReservationsDto>("/api/reservations/mine", LibraryApiFactory.Json))!;

    private async Task<Copy> CopyAsync(string code)
    {
        using var scope = _factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<LibraryDbContext>().Copies.AsNoTracking().SingleAsync(c => c.Code == code);
    }

    private async Task SetStateAsync(int copyId, CopyState state)
    {
        using var scope = _factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<LibraryDbContext>().Copies
            .Where(c => c.Id == copyId).ExecuteUpdateAsync(s => s.SetProperty(c => c.State, state));
    }
}
