using System.Net;
using System.Net.Http.Json;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Library.Api.Tests;

// Own database: these tests add books, which would break the exact counts in SeedTests.
[CollectionDefinition(Name)]
public class CatalogCollection : ICollectionFixture<LibraryApiFactory>
{
    public const string Name = "Catalog";
}

[Collection(CatalogCollection.Name)]
public class CatalogTests(LibraryApiFactory factory)
{
    private readonly HttpClient _client = factory.CreateClientAs("dev-student-1");

    [Fact]
    public async Task ListBooks_SearchesTitleIgnoringCaseAndLithuanianLetters()
    {
        var data = await AddBooksAsync();

        var page = await ListAsync($"search=SESELY {data.Tag}");

        Assert.Equal(data.Lithuanian, Assert.Single(page.Items).Id);
    }

    [Fact]
    public async Task ListBooks_SearchesAuthor()
    {
        var data = await AddBooksAsync();

        var page = await ListAsync($"search=brown {data.Tag}");

        Assert.Equal(data.English, Assert.Single(page.Items).Id);
    }

    [Fact]
    public async Task ListBooks_SearchWithWildcard_MatchesItLiterally()
    {
        var data = await AddBooksAsync();

        var page = await ListAsync($"search=%25{data.Tag}");

        Assert.Empty(page.Items);
    }

    [Fact]
    public async Task ListBooks_FiltersByCategoryAndLanguage()
    {
        var data = await AddBooksAsync();

        var byCategory = await ListAsync($"search={data.Tag}&categoryId={data.Category}");
        var byLanguage = await ListAsync($"search={data.Tag}&language=Lt");

        Assert.Equal([data.Lithuanian, data.English], byCategory.Items.Select(b => b.Id).Order());
        Assert.Equal(data.Lithuanian, Assert.Single(byLanguage.Items).Id);
    }

    [Fact]
    public async Task ListBooks_WithoutBranch_CountsFreeCopiesInAllBranches()
    {
        var data = await AddBooksAsync();

        var page = await ListAsync($"search={data.Tag}");

        var free = page.Items.ToDictionary(b => b.Id, b => b.FreeCopies);
        Assert.Equal(2, free[data.Lithuanian]);
        Assert.Equal(1, free[data.English]);
        Assert.Equal(0, free[data.NoFree]);
    }

    [Fact]
    public async Task ListBooks_WithBranch_ShowsOnlyBooksHeldThereWithFreeCopiesThere()
    {
        var data = await AddBooksAsync();

        var page = await ListAsync($"search={data.Tag}&branchId={data.South}");

        var free = page.Items.ToDictionary(b => b.Id, b => b.FreeCopies);
        Assert.Equal([data.Lithuanian, data.English, data.NoFree], free.Keys.Order());
        Assert.Equal(0, free[data.Lithuanian]);
        Assert.Equal(1, free[data.English]);
        Assert.Equal(0, free[data.NoFree]);
    }

    [Fact]
    public async Task ListBooks_WithBranch_IgnoresLostCopies()
    {
        var data = await AddBooksAsync();

        var page = await ListAsync($"search={data.Tag}&branchId={data.North}");

        Assert.Equal([data.Lithuanian, data.NoFree], page.Items.Select(b => b.Id).Order());
    }

    [Fact]
    public async Task ListBooks_AvailableOnly_SkipsBooksWithoutFreeCopies()
    {
        var data = await AddBooksAsync();

        var anywhere = await ListAsync($"search={data.Tag}&availableOnly=true");
        var atNorth = await ListAsync($"search={data.Tag}&availableOnly=true&branchId={data.North}");

        Assert.Equal([data.Lithuanian, data.English], anywhere.Items.Select(b => b.Id).Order());
        Assert.Equal(data.Lithuanian, Assert.Single(atNorth.Items).Id);
    }

    [Theory]
    [InlineData("", new[] { "Altorių", "Moby", "Zebra" })]
    [InlineData("&sort=Title", new[] { "Altorių", "Moby", "Zebra" })]
    [InlineData("&sort=Author", new[] { "Zebra", "Moby", "Altorių" })]
    public async Task ListBooks_SortsByTitleOrAuthor(string sort, string[] expectedTitles)
    {
        var data = await AddBooksAsync();

        var page = await ListAsync($"search={data.Tag}{sort}");

        Assert.Equal(expectedTitles, page.Items.Select(b => b.Title.Split(' ')[0]));
    }

    [Fact]
    public async Task ListBooks_SortsTitlesInLithuanianOrder()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var tag = Guid.NewGuid().ToString("N")[..8];
        var category = await db.Categories.FirstAsync();
        db.Books.AddRange(
            Book($"Šarūnas {tag}", "A", null, BookLanguage.Lt, category),
            Book($"Sutkus {tag}", "A", null, BookLanguage.Lt, category),
            Book($"Tadas {tag}", "A", null, BookLanguage.Lt, category));
        await db.SaveChangesAsync();

        var page = await ListAsync($"search={tag}");

        // Lithuanian puts Š after S; most other collations mix them.
        Assert.Equal(["Sutkus", "Šarūnas", "Tadas"], page.Items.Select(b => b.Title.Split(' ')[0]));
    }

    [Fact]
    public async Task ListBooks_SortedByNewest_PutsBooksWithoutYearLast()
    {
        var data = await AddBooksAsync();
        await AddUndatedBookAsync(data.Tag);

        var page = await ListAsync($"search={data.Tag}&sort=Newest");

        Assert.Equal(["Zebra", "Altorių", "Moby", "Undated"], page.Items.Select(b => b.Title.Split(' ')[0]));
    }

    [Fact]
    public async Task ListBooks_ReturnsTheRequestedPage()
    {
        var data = await AddBooksAsync();

        var page = await ListAsync($"search={data.Tag}&page=2&pageSize=2");

        Assert.Equal(data.English, Assert.Single(page.Items).Id);
        Assert.Equal(3, page.TotalCount);
    }

    [Theory]
    [InlineData("sort=Rating")]
    [InlineData("sort=7")]
    [InlineData("language=7")]
    [InlineData("pageSize=101")]
    public async Task ListBooks_WithBadQuery_Returns400(string query)
    {
        var response = await _client.GetAsync($"/api/books?{query}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task ListBooks_WhenAnonymous_Returns401()
    {
        var response = await factory.CreateClient().GetAsync("/api/books");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task GetBook_ReturnsDetailsWithFreeAndTotalCopiesPerBranch()
    {
        var data = await AddBooksAsync();

        var book = await _client.GetFromJsonAsync<BookDetailsDto>($"/api/books/{data.Lithuanian}", LibraryApiFactory.Json);

        Assert.Equal($"Altorių šešėly {data.Tag}", book!.Title);
        Assert.Equal(1933, book.Year);
        Assert.Equal(data.Category, book.Category.Id);
        var branches = book.Branches.ToDictionary(b => b.BranchId);
        Assert.Equal([data.North, data.South], branches.Keys.Order());
        Assert.Equal((2, 3), (branches[data.North].FreeCopies, branches[data.North].TotalCopies));
        Assert.Equal((0, 1), (branches[data.South].FreeCopies, branches[data.South].TotalCopies));
    }

    [Fact]
    public async Task GetBook_LeavesOutLostCopies()
    {
        var data = await AddBooksAsync();

        var book = await _client.GetFromJsonAsync<BookDetailsDto>($"/api/books/{data.English}", LibraryApiFactory.Json);

        var branch = Assert.Single(book!.Branches);
        Assert.Equal((data.South, 1, 1), (branch.BranchId, branch.FreeCopies, branch.TotalCopies));
    }

    [Fact]
    public async Task GetBook_WithoutCopies_HasNoBranches()
    {
        var data = await AddBooksAsync();
        var undated = await AddUndatedBookAsync(data.Tag);

        var book = await _client.GetFromJsonAsync<BookDetailsDto>($"/api/books/{undated}", LibraryApiFactory.Json);

        Assert.Empty(book!.Branches);
    }

    [Fact]
    public async Task GetBook_Unknown_Returns404()
    {
        var response = await _client.GetAsync("/api/books/999999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal(MessageKeys.BookNotFound, problem!.Detail);
    }

    private async Task<PagedResultDto<BookListItemDto>> ListAsync(string query) =>
        (await _client.GetFromJsonAsync<PagedResultDto<BookListItemDto>>($"/api/books?{query}", LibraryApiFactory.Json))!;

    // Three books whose titles share a unique tag, so a search for the tag returns only them:
    // Lithuanian: North 2 free + 1 reserved, South 1 borrowed.
    // English:    South 1 free, North 1 lost.
    // NoFree:     North 1 borrowed, South 1 overdue (other category).
    private async Task<TestBooks> AddBooksAsync()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var tag = Guid.NewGuid().ToString("N")[..8];

        var category = new Category { NameLt = $"Kategorija {tag}", NameEn = $"Category {tag}" };
        var otherCategory = new Category { NameLt = $"Kita {tag}", NameEn = $"Other {tag}" };
        var north = new Branch { NameLt = $"Šiaurės {tag}", NameEn = $"North {tag}", Address = "Šiaurės g. 1" };
        var south = new Branch { NameLt = $"Pietų {tag}", NameEn = $"South {tag}", Address = "Pietų g. 1" };

        var lithuanian = Book($"Altorių šešėly {tag}", "Vincas Mykolaitis-Putinas", 1933, BookLanguage.Lt, category);
        var english = Book($"Zebra {tag}", $"Ann Brown {tag}", 2020, BookLanguage.En, category);
        var noFree = Book($"Moby {tag}", "Herman Melville", 1851, BookLanguage.En, otherCategory);

        db.Copies.AddRange(
            Copy(lithuanian, north, CopyState.Available),
            Copy(lithuanian, north, CopyState.Available),
            Copy(lithuanian, north, CopyState.Reserved),
            Copy(lithuanian, south, CopyState.Borrowed),
            Copy(english, south, CopyState.Available),
            Copy(english, north, CopyState.Lost),
            Copy(noFree, north, CopyState.Borrowed),
            Copy(noFree, south, CopyState.Overdue));
        await db.SaveChangesAsync();

        return new TestBooks(tag, category.Id, north.Id, south.Id, lithuanian.Id, english.Id, noFree.Id);
    }

    private async Task<int> AddUndatedBookAsync(string tag)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var book = Book($"Undated {tag}", "Anonymous", null, BookLanguage.Other, await db.Categories.FirstAsync());
        db.Books.Add(book);
        await db.SaveChangesAsync();
        return book.Id;
    }

    private static Book Book(string title, string author, int? year, BookLanguage language, Category category) =>
        new() { Title = title, Author = author, Year = year, Language = language, CoverUrl = "https://example.com/cover.jpg", Category = category };

    private static Copy Copy(Book book, Branch branch, CopyState state) =>
        new() { Code = CopyCodeGenerator.NewCode(), Book = book, Branch = branch, State = state };

    private sealed record TestBooks(string Tag, int Category, int North, int South, int Lithuanian, int English, int NoFree);
}
