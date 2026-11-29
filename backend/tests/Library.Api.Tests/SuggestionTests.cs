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

// In the voting collection: adding a suggestion to the wishlist puts an item on the ballot.
[Collection(VotingCollection.Name)]
public class SuggestionTests(VotingApiFactory factory) : IAsyncLifetime
{
    private const string Librarian = "dev-librarian-1";

    public Task InitializeAsync() => factory.ResetVotingAsync();

    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task Create_ShowsUpInMySuggestionsAsNew()
    {
        var reader = NewReader();
        var me = await reader.GetMeAsync();

        var response = await reader.PostAsJsonAsync("/api/suggestions", new
        {
            Title = "  Baltaragio malūnas ",
            Author = "",
            LinkOrIsbn = "9785415023964",
            Note = "Klasika",
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var mine = Assert.Single(await GetMineAsync(reader));
        Assert.Equal(
            ("Baltaragio malūnas", (string?)null, "9785415023964", "Klasika", SuggestionStatus.New, me.DisplayName),
            (mine.Title, mine.Author, mine.LinkOrIsbn, mine.Note, mine.Status, mine.SuggestedBy));
    }

    [Fact]
    public async Task Mine_ShowsOnlyMyOwnNewestFirst()
    {
        var reader = NewReader();
        await SuggestAsync(reader, "Pirma");
        await SuggestAsync(reader, "Antra");
        await SuggestAsync(NewReader(), "Kito skaitytojo");

        var mine = await GetMineAsync(reader);

        Assert.Equal(["Antra", "Pirma"], mine.Select(s => s.Title));
    }

    [Theory]
    [InlineData("", null)]
    [InlineData("Pavadinimas", 1001)]
    public async Task Create_Invalid_Returns400(string title, int? noteLength)
    {
        var response = await NewReader().PostAsJsonAsync("/api/suggestions", new
        {
            Title = title,
            Note = noteLength is null ? null : new string('a', noteLength.Value),
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task StaffList_PutsTheOnesWaitingForReviewFirst()
    {
        var reader = NewReader();
        var dismissed = await SuggestAsync(reader, "Atmestas");
        var waiting = await SuggestAsync(reader, "Laukia");
        await Staff().PostAsync($"/api/admin/suggestions/{dismissed.Id}/dismiss", null);

        var all = (await Staff().GetFromJsonAsync<List<SuggestionDto>>("/api/admin/suggestions", LibraryApiFactory.Json))!;

        Assert.All(all.SkipWhile(s => s.Status == SuggestionStatus.New), s => Assert.NotEqual(SuggestionStatus.New, s.Status));
        Assert.True(all.FindIndex(s => s.Id == waiting.Id) < all.FindIndex(s => s.Id == dismissed.Id));
    }

    [Fact]
    public async Task AddToWishlist_CreatesTheItemFromStaffsFormAndTheReaderSeesTheStatus()
    {
        var reader = NewReader();
        var suggestion = await SuggestAsync(reader, "Klara and the Sun");
        var isbn = GoogleBooksFake.NewIsbn();
        factory.GoogleBooks.AddBook(isbn, cover: GoogleBooksFake.Png);

        var response = await Staff().PostAsJsonAsync(
            $"/api/admin/suggestions/{suggestion.Id}/wishlist", new { Title = "Klara and the Sun", Author = "Kazuo Ishiguro", Isbn = isbn });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var item = (await response.Content.ReadFromJsonAsync<WishlistItemDto>(LibraryApiFactory.Json))!;
        Assert.Equal((WishlistStatus.Proposed, "Kazuo Ishiguro"), (item.Status, item.Author));
        Assert.NotNull(item.CoverUrl);
        Assert.Equal(SuggestionStatus.AddedToWishlist, Assert.Single(await GetMineAsync(reader)).Status);
        Assert.Equal(item.Id, await LinkedItemIdAsync(suggestion.Id));
        var round = await reader.GetFromJsonAsync<VotingRoundDto>("/api/voting/current", LibraryApiFactory.Json);
        Assert.Equal(item.Id, Assert.Single(round!.Items).Id);
    }

    [Fact]
    public async Task AddToWishlist_Twice_Returns409AndMakesOneItem()
    {
        var suggestion = await SuggestAsync(NewReader(), "Knyga");
        await AddToWishlistAsync(suggestion.Id);

        var response = await AddToWishlistAsync(suggestion.Id);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.SuggestionAlreadyReviewed);
        Assert.Single(await AllItemsAsync());
    }

    [Fact]
    public async Task AddToWishlist_TwoStaffAtOnce_OnlyOneSucceeds()
    {
        var suggestion = await SuggestAsync(NewReader(), "Knyga");

        var responses = await Task.WhenAll(AddToWishlistAsync(suggestion.Id), AddToWishlistAsync(suggestion.Id));

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Conflict], responses.Select(r => r.StatusCode).Order());
        Assert.Single(await AllItemsAsync());
    }

    [Fact]
    public async Task AddToWishlist_AfterDismissing_Returns409()
    {
        var suggestion = await SuggestAsync(NewReader(), "Knyga");
        await Staff().PostAsync($"/api/admin/suggestions/{suggestion.Id}/dismiss", null);

        var response = await AddToWishlistAsync(suggestion.Id);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.SuggestionAlreadyReviewed);
    }

    [Fact]
    public async Task AddToWishlist_WithoutAuthor_Returns400AndTheSuggestionStaysNew()
    {
        // The suggestion's author is optional, but an item needs one: staff fill it in.
        var reader = NewReader();
        var suggestion = await SuggestAsync(reader, "Knyga");

        var response = await Staff().PostAsJsonAsync($"/api/admin/suggestions/{suggestion.Id}/wishlist", new { Title = "Knyga" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(SuggestionStatus.New, Assert.Single(await GetMineAsync(reader)).Status);
    }

    [Fact]
    public async Task Dismiss_TheReaderSeesItDismissed()
    {
        var reader = NewReader();
        var suggestion = await SuggestAsync(reader, "Knyga");

        var response = await Staff().PostAsync($"/api/admin/suggestions/{suggestion.Id}/dismiss", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(SuggestionStatus.Dismissed, Assert.Single(await GetMineAsync(reader)).Status);
    }

    [Fact]
    public async Task Dismiss_UnknownSuggestion_Returns404()
    {
        var response = await Staff().PostAsync("/api/admin/suggestions/999999/dismiss", null);

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.SuggestionNotFound);
    }

    [Fact]
    public async Task StaffEndpoints_AsReader_Return403()
    {
        var reader = NewReader();
        var suggestion = await SuggestAsync(reader, "Knyga");

        var responses = await Task.WhenAll(
            reader.GetAsync("/api/admin/suggestions"),
            reader.PostAsync($"/api/admin/suggestions/{suggestion.Id}/dismiss", null),
            reader.PostAsJsonAsync($"/api/admin/suggestions/{suggestion.Id}/wishlist", new { Title = "Knyga", Author = "Autorius" }));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode));
    }

    private HttpClient Staff() => factory.CreateClientAs(Librarian);

    private HttpClient NewReader() => factory.CreateClientAs($"test-{Guid.NewGuid()}");

    private static async Task<SuggestionDto> SuggestAsync(HttpClient reader, string title)
    {
        var response = await reader.PostAsJsonAsync("/api/suggestions", new { Title = title });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<SuggestionDto>(LibraryApiFactory.Json))!;
    }

    private static async Task<List<SuggestionDto>> GetMineAsync(HttpClient reader) =>
        (await reader.GetFromJsonAsync<List<SuggestionDto>>("/api/suggestions/mine", LibraryApiFactory.Json))!;

    private Task<HttpResponseMessage> AddToWishlistAsync(int suggestionId) =>
        Staff().PostAsJsonAsync($"/api/admin/suggestions/{suggestionId}/wishlist", new { Title = "Knyga", Author = "Autorius" });

    private async Task<List<WishlistItemDto>> AllItemsAsync() =>
        (await Staff().GetFromJsonAsync<List<WishlistItemDto>>("/api/admin/wishlist", LibraryApiFactory.Json))!;

    private async Task<int?> LinkedItemIdAsync(int suggestionId)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        return await db.BookSuggestions.Where(s => s.Id == suggestionId).Select(s => s.WishlistItemId).SingleAsync();
    }
}
