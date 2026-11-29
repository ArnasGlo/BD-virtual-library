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

[Collection(VotingCollection.Name)]
public class WishlistAdminTests(VotingApiFactory factory) : IAsyncLifetime
{
    private const string Librarian = "dev-librarian-1";

    public Task InitializeAsync() => factory.ResetVotingAsync();

    public Task DisposeAsync() => Task.CompletedTask;

    private GoogleBooksFake Google => factory.GoogleBooks;

    [Fact]
    public async Task Lookup_KnownIsbn_FillsTheFormWithAnHttpsCoverLink()
    {
        var isbn = GoogleBooksFake.NewIsbn();
        Google.AddBook(isbn);

        var response = await Staff().GetAsync($"/api/admin/books/lookup?isbn={isbn}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var book = (await response.Content.ReadFromJsonAsync<BookLookupDto>(LibraryApiFactory.Json))!;
        Assert.Equal(("Project Hail Mary", "Andy Weir, Kitas Autorius", 2021), (book.Title, book.Author, book.Year));
        Assert.StartsWith("https://books.google.com/books/content?id=", book.CoverUrl);
    }

    [Fact]
    public async Task Lookup_SendsTheKeyInAHeaderNotInTheLink()
    {
        // Links end up in logs; headers don't.
        var isbn = GoogleBooksFake.NewIsbn();

        await Staff().GetAsync($"/api/admin/books/lookup?isbn={isbn}");

        var request = Google.Requests.Last(r => r.Uri.Query.Contains(isbn));
        Assert.Equal(LibraryApiFactory.TestGoogleBooksKey, request.ApiKey);
        Assert.DoesNotContain("key", request.Uri.Query);
    }

    [Fact]
    public async Task Lookup_UnknownIsbn_Returns404()
    {
        var response = await Staff().GetAsync($"/api/admin/books/lookup?isbn={GoogleBooksFake.NewIsbn()}");

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.IsbnNotFound);
    }

    [Fact]
    public async Task Lookup_WhenGoogleIsDown_Returns503()
    {
        Google.IsDown = true;
        try
        {
            var response = await Staff().GetAsync($"/api/admin/books/lookup?isbn={GoogleBooksFake.NewIsbn()}");

            await AssertProblemAsync(response, HttpStatusCode.ServiceUnavailable, MessageKeys.GoogleBooksUnavailable);
        }
        finally
        {
            Google.IsDown = false;
        }
    }

    [Theory]
    [InlineData("978-0-593-13520-4")]
    [InlineData("12345")]
    [InlineData("")]
    public async Task Lookup_NotAnIsbn_Returns400(string isbn)
    {
        var response = await Staff().GetAsync($"/api/admin/books/lookup?isbn={isbn}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Create_WithIsbn_StoresTheCoverAndAnyoneCanLoadIt()
    {
        var isbn = GoogleBooksFake.NewIsbn();
        Google.AddBook(isbn, cover: GoogleBooksFake.Png);

        var item = await CreateOkAsync(isbn);

        Assert.Equal(WishlistStatus.Proposed, item.Status);
        Assert.Equal($"/api/wishlist/{item.Id}/cover?v={isbn}", item.CoverUrl);
        // No sign-in header: an <img> tag can't send one.
        var cover = await factory.CreateClient().GetAsync(item.CoverUrl);
        Assert.Equal(HttpStatusCode.OK, cover.StatusCode);
        Assert.Equal("image/png", cover.Content.Headers.ContentType!.MediaType);
        Assert.Equal(GoogleBooksFake.Png, await cover.Content.ReadAsByteArrayAsync());
        // And it is on the ballot straight away.
        var round = await NewReader().GetFromJsonAsync<VotingRoundDto>("/api/voting/current", LibraryApiFactory.Json);
        Assert.Equal(item.CoverUrl, Assert.Single(round!.Items).CoverUrl);
    }

    [Fact]
    public async Task Create_WithoutIsbn_SavesWithoutCover()
    {
        var item = await CreateOkAsync(isbn: null);

        Assert.Null(item.CoverUrl);
        Assert.Equal(("Pavadinimas", "Autorius", "Pastaba"), (item.Title, item.Author, item.Note));
    }

    [Fact]
    public async Task Create_WhenGoogleIsDown_StillSavesWithoutCover()
    {
        Google.IsDown = true;
        try
        {
            var item = await CreateOkAsync(GoogleBooksFake.NewIsbn());

            Assert.Null(item.CoverUrl);
        }
        finally
        {
            Google.IsDown = false;
        }
    }

    [Fact]
    public async Task Create_CoverOver2Mb_IsNotStored()
    {
        var isbn = GoogleBooksFake.NewIsbn();
        var huge = new byte[GoogleBooksClient.MaxCoverBytes + 1];
        GoogleBooksFake.Png.CopyTo(huge, 0);
        Google.AddBook(isbn, cover: huge);

        var item = await CreateOkAsync(isbn);

        Assert.Null(item.CoverUrl);
    }

    [Fact]
    public async Task Create_CoverThatIsNotAnImage_IsNotStored()
    {
        var isbn = GoogleBooksFake.NewIsbn();
        Google.AddBook(isbn, cover: "<html>not an image</html>"u8.ToArray());

        var item = await CreateOkAsync(isbn);

        Assert.Null(item.CoverUrl);
    }

    [Fact]
    public async Task Create_CoverLinkToAnotherHost_IsNeverFetched()
    {
        // Whatever the answer says, the server only downloads from Google's image hosts.
        var isbn = GoogleBooksFake.NewIsbn();
        Google.AddBook(isbn, cover: GoogleBooksFake.Png, thumbnail: $"http://169.254.169.254/latest/{isbn}");

        var item = await CreateOkAsync(isbn);

        Assert.Null(item.CoverUrl);
        Assert.DoesNotContain(Google.Requests, r => r.Uri.Host == "169.254.169.254");
    }

    [Fact]
    public async Task Create_InvalidRequest_Returns400()
    {
        var response = await Staff().PostAsJsonAsync("/api/admin/wishlist", new { Title = "", Author = "Autorius" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Update_SameIsbn_DoesNotDownloadTheCoverAgain()
    {
        var isbn = GoogleBooksFake.NewIsbn();
        Google.AddBook(isbn, cover: GoogleBooksFake.Png);
        var item = await CreateOkAsync(isbn);

        var updated = await UpdateOkAsync(item.Id, isbn, title: "Naujas pavadinimas");

        Assert.Equal(("Naujas pavadinimas", item.CoverUrl), (updated.Title, updated.CoverUrl));
        Assert.Equal(1, Google.CoverDownloads(isbn));
    }

    [Fact]
    public async Task Update_NewIsbn_ReplacesTheCoverAndItsLink()
    {
        var (oldIsbn, newIsbn) = (GoogleBooksFake.NewIsbn(), GoogleBooksFake.NewIsbn());
        Google.AddBook(oldIsbn, cover: GoogleBooksFake.Png);
        Google.AddBook(newIsbn, cover: GoogleBooksFake.Jpeg);
        var item = await CreateOkAsync(oldIsbn);

        var updated = await UpdateOkAsync(item.Id, newIsbn);

        Assert.Equal($"/api/wishlist/{item.Id}/cover?v={newIsbn}", updated.CoverUrl);
        var cover = await factory.CreateClient().GetAsync(updated.CoverUrl);
        Assert.Equal("image/jpeg", cover.Content.Headers.ContentType!.MediaType);
    }

    [Fact]
    public async Task Update_IsbnRemoved_RemovesTheCover()
    {
        var isbn = GoogleBooksFake.NewIsbn();
        Google.AddBook(isbn, cover: GoogleBooksFake.Png);
        var item = await CreateOkAsync(isbn);

        var updated = await UpdateOkAsync(item.Id, isbn: null);

        Assert.Null(updated.CoverUrl);
        Assert.Equal(HttpStatusCode.NotFound, (await factory.CreateClient().GetAsync($"/api/wishlist/{item.Id}/cover")).StatusCode);
    }

    [Fact]
    public async Task Update_AfterAFailedDownload_SavingAgainRetries()
    {
        var isbn = GoogleBooksFake.NewIsbn();
        var item = await CreateOkAsync(isbn);
        Google.AddBook(isbn, cover: GoogleBooksFake.Png);

        var updated = await UpdateOkAsync(item.Id, isbn);

        Assert.NotNull(updated.CoverUrl);
    }

    [Fact]
    public async Task Update_UnknownItem_Returns404()
    {
        var response = await Staff().PutAsJsonAsync("/api/admin/wishlist/999999", ItemRequest(null));

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.WishlistItemNotFound);
    }

    [Fact]
    public async Task List_ShowsThisRoundsVotesAndWhatCanBeDeleted()
    {
        var voted = await CreateOkAsync(null);
        var fresh = await CreateOkAsync(null);
        await NewReader().PutAsJsonAsync("/api/voting/current/vote", new { WishlistItemId = voted.Id });

        var items = await Staff().GetFromJsonAsync<List<WishlistItemDto>>("/api/admin/wishlist", LibraryApiFactory.Json);

        Assert.Equal([(fresh.Id, 0, true), (voted.Id, 1, false)], items!.Select(i => (i.Id, i.Votes, i.CanDelete)));
    }

    [Fact]
    public async Task List_ShowsTheBallotFirstThenTheWinnersInTheOrderStaffHandleThem()
    {
        // Statuses are stored as text, so sorting by the column alone would put them in alphabetical order.
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
            var now = factory.Clock.GetUtcNow();
            foreach (var (status, age) in new[]
            {
                (WishlistStatus.InLibrary, 4), (WishlistStatus.Won, 3), (WishlistStatus.Ordered, 2),
                (WishlistStatus.Proposed, 5), (WishlistStatus.Proposed, 1),
            })
            {
                db.WishlistItems.Add(new WishlistItem { Title = $"{status} {age}", Author = "A", Status = status, CreatedAt = now.AddDays(-age) });
            }

            await db.SaveChangesAsync();
        }

        var items = await Staff().GetFromJsonAsync<List<WishlistItemDto>>("/api/admin/wishlist", LibraryApiFactory.Json);

        Assert.Equal(["Proposed 1", "Proposed 5", "Won 3", "Ordered 2", "InLibrary 4"], items!.Select(i => i.Title));
    }

    [Fact]
    public async Task SaveWithBlankIsbn_StoresNoIsbnAndNeverAsksGoogle()
    {
        var before = Google.Requests.Count();

        var created = await CreateOkAsync(isbn: "");
        var updated = await UpdateOkAsync(created.Id, isbn: "");

        Assert.Equal((null, null), (created.Isbn, updated.Isbn));
        Assert.Equal(before, Google.Requests.Count());
    }

    [Fact]
    public async Task DeleteWhileSomeoneVotes_EitherWinsButNeverFails()
    {
        // The vote can land between the delete's "nobody voted" check and the delete itself.
        for (var i = 0; i < 15; i++)
        {
            var item = await CreateOkAsync(null);

            var deleting = Staff().DeleteAsync($"/api/admin/wishlist/{item.Id}");
            var voting = NewReader().PutAsJsonAsync("/api/voting/current/vote", new { WishlistItemId = item.Id });
            await Task.WhenAll(deleting, voting);
            var (delete, vote) = (await deleting, await voting);

            var outcome = (delete.StatusCode, vote.StatusCode);
            Assert.True(
                outcome is (HttpStatusCode.NoContent or HttpStatusCode.Conflict, HttpStatusCode.NoContent or HttpStatusCode.NotFound),
                $"delete {outcome.Item1}, vote {outcome.Item2}");
        }
    }

    [Fact]
    public async Task Delete_NobodyVoted_RemovesIt()
    {
        var item = await CreateOkAsync(null);

        var response = await Staff().DeleteAsync($"/api/admin/wishlist/{item.Id}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty((await Staff().GetFromJsonAsync<List<WishlistItemDto>>("/api/admin/wishlist", LibraryApiFactory.Json))!);
    }

    [Fact]
    public async Task Delete_SomeoneVoted_Returns409()
    {
        var item = await CreateOkAsync(null);
        await NewReader().PutAsJsonAsync("/api/voting/current/vote", new { WishlistItemId = item.Id });

        var response = await Staff().DeleteAsync($"/api/admin/wishlist/{item.Id}");

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.WishlistItemInUse);
    }

    [Fact]
    public async Task Delete_ItemMadeFromASuggestion_SendsTheSuggestionBackToReview()
    {
        var item = await CreateOkAsync(null);
        var suggestionId = await AddSuggestionLinkedToAsync(item.Id);

        await Staff().DeleteAsync($"/api/admin/wishlist/{item.Id}");

        using var scope = factory.Services.CreateScope();
        var suggestion = await scope.ServiceProvider.GetRequiredService<LibraryDbContext>().BookSuggestions.SingleAsync(s => s.Id == suggestionId);
        Assert.Equal((SuggestionStatus.New, (int?)null), (suggestion.Status, suggestion.WishlistItemId));
    }

    [Fact]
    public async Task Status_WonToOrderedToInLibrary_LinksTheBookForTheWinnersList()
    {
        var item = await AddWinnerAsync();
        var book = await AddBookAsync(factory);

        var ordered = await ChangeStatusAsync(item, WishlistStatus.Ordered);
        var inLibrary = await ChangeStatusAsync(item, WishlistStatus.InLibrary, book.BookId);

        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NoContent), (ordered.StatusCode, inLibrary.StatusCode));
        var winner = Assert.Single((await NewReader().GetFromJsonAsync<List<VotingWinnerDto>>("/api/voting/winners", LibraryApiFactory.Json))!);
        Assert.Equal((WishlistStatus.InLibrary, (int?)book.BookId), (winner.Status, winner.BookId));
    }

    [Theory]
    [InlineData(WishlistStatus.Won)]
    [InlineData(WishlistStatus.InLibrary)]
    [InlineData(WishlistStatus.Proposed)]
    public async Task Status_SkippingOrGoingBack_Returns409(WishlistStatus target)
    {
        // From Won only Ordered is allowed; Proposed → Won happens only when a round closes.
        var item = await AddWinnerAsync();
        var book = await AddBookAsync(factory);

        var response = await ChangeStatusAsync(item, target, book.BookId);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.WishlistStatusNotAllowed);
    }

    [Fact]
    public async Task Status_ProposedItem_CannotBeOrderedByHand()
    {
        var item = await CreateOkAsync(null);

        var response = await ChangeStatusAsync(item.Id, WishlistStatus.Ordered);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.WishlistStatusNotAllowed);
    }

    [Fact]
    public async Task Status_InLibraryWithoutABook_Returns400()
    {
        var item = await AddWinnerAsync();
        await ChangeStatusAsync(item, WishlistStatus.Ordered);

        var response = await ChangeStatusAsync(item, WishlistStatus.InLibrary);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Status_InLibraryWithAnUnknownBook_Returns404()
    {
        var item = await AddWinnerAsync();
        await ChangeStatusAsync(item, WishlistStatus.Ordered);

        var response = await ChangeStatusAsync(item, WishlistStatus.InLibrary, 999_999);

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.BookNotFound);
    }

    [Fact]
    public async Task StaffEndpoints_AsReader_Return403()
    {
        var reader = NewReader();

        var responses = await Task.WhenAll(
            reader.GetAsync("/api/admin/wishlist"),
            reader.PostAsJsonAsync("/api/admin/wishlist", ItemRequest(null)),
            reader.GetAsync($"/api/admin/books/lookup?isbn={GoogleBooksFake.NewIsbn()}"));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode));
    }

    [Fact]
    public async Task Cover_ItemWithoutOne_Returns404()
    {
        var item = await CreateOkAsync(null);

        var response = await factory.CreateClient().GetAsync($"/api/wishlist/{item.Id}/cover");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    private HttpClient Staff() => factory.CreateClientAs(Librarian);

    private HttpClient NewReader() => factory.CreateClientAs($"test-{Guid.NewGuid()}");

    private static object ItemRequest(string? isbn, string title = "Pavadinimas") =>
        new { Title = title, Author = "Autorius", Isbn = isbn, Note = "Pastaba" };

    private async Task<WishlistItemDto> CreateOkAsync(string? isbn)
    {
        var response = await Staff().PostAsJsonAsync("/api/admin/wishlist", ItemRequest(isbn));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<WishlistItemDto>(LibraryApiFactory.Json))!;
    }

    private async Task<WishlistItemDto> UpdateOkAsync(int id, string? isbn, string title = "Pavadinimas")
    {
        var response = await Staff().PutAsJsonAsync($"/api/admin/wishlist/{id}", ItemRequest(isbn, title));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<WishlistItemDto>(LibraryApiFactory.Json))!;
    }

    private Task<HttpResponseMessage> ChangeStatusAsync(int id, WishlistStatus status, int? bookId = null) =>
        Staff().PostAsJsonAsync($"/api/admin/wishlist/{id}/status", new { Status = status.ToString(), BookId = bookId });

    // A winner of a closed October round, as the job would leave it.
    private async Task<int> AddWinnerAsync()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var item = new WishlistItem { Title = "Laimėtoja", Author = "Autorius", Status = WishlistStatus.Won, CreatedAt = factory.Clock.GetUtcNow().AddDays(-40) };
        db.VotingRounds.Add(new VotingRound { Month = new DateOnly(2026, 10, 1), ClosedAt = factory.Clock.GetUtcNow().AddDays(-15), WinnerItem = item });
        await db.SaveChangesAsync();
        return item.Id;
    }

    private async Task<int> AddSuggestionLinkedToAsync(int itemId)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var suggestion = new BookSuggestion
        {
            Title = "Pasiūlymas",
            Status = SuggestionStatus.AddedToWishlist,
            WishlistItemId = itemId,
            CreatedAt = factory.Clock.GetUtcNow(),
            UserId = await db.Users.Select(u => u.Id).FirstAsync(),
        };
        db.BookSuggestions.Add(suggestion);
        await db.SaveChangesAsync();
        return suggestion.Id;
    }
}
