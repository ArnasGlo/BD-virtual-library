using System.Net;
using System.Net.Http.Headers;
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
public class BookFormTests(ReservationApiFactory factory)
{
    private const string Librarian = "dev-librarian-1";

    [Fact]
    public async Task Create_WithOutsideCoverLink_SavesTheBook()
    {
        var category = await AnyCategoryIdAsync();

        var response = await Staff().PostAsync("/api/admin/books", Form(new()
        {
            ["title"] = "  Naujas romanas ",
            ["author"] = "Autorė",
            ["isbn"] = GoogleBooksFake.NewIsbn(),
            ["year"] = "2024",
            ["language"] = "En",
            ["categoryId"] = $"{category}",
            ["description"] = "Apie viską",
            ["coverUrl"] = "https://covers.openlibrary.org/b/id/1-L.jpg",
        }));

        var book = await ReadBookAsync(response);
        Assert.Equal(("Naujas romanas", "Autorė", 2024, BookLanguage.En, category), (book.Title, book.Author, book.Year, book.Language, book.CategoryId));
        Assert.Equal(("https://covers.openlibrary.org/b/id/1-L.jpg", false, true), (book.CoverUrl, book.CoverStored, book.CanDelete));
        // The new book is in the catalog right away.
        var details = await Staff().GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.Id}", LibraryApiFactory.Json);
        Assert.Equal("Apie viską", details!.Description);
    }

    [Fact]
    public async Task Create_WithUploadedCover_StoresItAndServesItWithoutSignIn()
    {
        var response = await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync(), GoogleBooksFake.Png));

        var book = await ReadBookAsync(response);
        Assert.True(book.CoverStored);
        Assert.Matches($"^/api/books/{book.Id}/cover\\?v=[0-9a-f]{{8}}$", book.CoverUrl);
        var cover = await factory.CreateClient().GetAsync(book.CoverUrl);
        Assert.Equal(HttpStatusCode.OK, cover.StatusCode);
        Assert.Equal("image/png", cover.Content.Headers.ContentType!.MediaType);
        Assert.Equal(GoogleBooksFake.Png, await cover.Content.ReadAsByteArrayAsync());
        Assert.Contains("max-age", cover.Headers.CacheControl!.ToString());
    }

    [Fact]
    public async Task Create_WithCoverFromIsbn_DownloadsGooglesCover()
    {
        var isbn = GoogleBooksFake.NewIsbn();
        factory.GoogleBooks.AddBook(isbn, GoogleBooksFake.Jpeg);
        var fields = await ValidFieldsAsync(isbn);
        fields["coverFromIsbn"] = "true";

        var book = await ReadBookAsync(await Staff().PostAsync("/api/admin/books", Form(fields)));

        Assert.True(book.CoverStored);
        Assert.Equal(GoogleBooksFake.Jpeg, await factory.CreateClient().GetByteArrayAsync(book.CoverUrl));
    }

    [Fact]
    public async Task Create_WithCoverFromIsbn_WhenGoogleHasNoImage_Returns409AndSavesNothing()
    {
        var isbn = GoogleBooksFake.NewIsbn();
        factory.GoogleBooks.AddBook(isbn);
        var fields = await ValidFieldsAsync(isbn);
        fields["coverFromIsbn"] = "true";

        var response = await Staff().PostAsync("/api/admin/books", Form(fields));

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.CoverNotFound);
        Assert.False(await BookWithIsbnExistsAsync(isbn));
    }

    [Fact]
    public async Task Create_WithoutAnyCover_Returns400()
    {
        var fields = await ValidFieldsAsync();
        fields.Remove("coverUrl");

        var response = await Staff().PostAsync("/api/admin/books", Form(fields));

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, MessageKeys.CoverRequired);
    }

    [Theory]
    [InlineData("http://example.com/cover.jpg")]
    [InlineData("/api/books/1/cover?v=12345678")]
    [InlineData("not a link")]
    public async Task Create_WithCoverLinkThatIsNotHttps_Returns400(string link)
    {
        var fields = await ValidFieldsAsync();
        fields["coverUrl"] = link;

        var response = await Staff().PostAsync("/api/admin/books", Form(fields));

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, MessageKeys.CoverInvalid);
    }

    [Fact]
    public async Task Create_WithUploadThatIsNotAnImage_Returns400()
    {
        // A text file named .png: the type comes from the content, not the name.
        var response = await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync(), "<html>"u8.ToArray()));

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, MessageKeys.CoverInvalid);
    }

    [Fact]
    public async Task Create_WithUploadOver2Mb_Returns400()
    {
        var big = new byte[GoogleBooksClient.MaxCoverBytes + 1];
        GoogleBooksFake.Png.CopyTo(big, 0);

        var response = await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync(), big));

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, MessageKeys.CoverInvalid);
    }

    [Fact]
    public async Task Create_WithIsbnOfAnotherBook_Returns409()
    {
        var isbn = GoogleBooksFake.NewIsbn();
        await ReadBookAsync(await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync(isbn))));

        var response = await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync(isbn)));

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.IsbnTaken);
    }

    [Fact]
    public async Task Create_WithUnknownCategory_Returns404()
    {
        var fields = await ValidFieldsAsync();
        fields["categoryId"] = "999999";

        var response = await Staff().PostAsync("/api/admin/books", Form(fields));

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.CategoryNotFound);
    }

    [Theory]
    [InlineData("title", "")]
    [InlineData("isbn", "978-1-2")]
    [InlineData("language", "")]
    [InlineData("year", "99999")]
    public async Task Create_WithInvalidField_Returns400(string field, string value)
    {
        var fields = await ValidFieldsAsync();
        fields[field] = value;

        var response = await Staff().PostAsync("/api/admin/books", Form(fields));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Update_WithoutNewCover_KeepsTheStoredOne()
    {
        var created = await ReadBookAsync(await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync(), GoogleBooksFake.Png)));
        var fields = await ValidFieldsAsync();
        fields["title"] = "Pataisytas";
        // The form sends back the link it got, which must not count as a new outside link.
        fields["coverUrl"] = created.CoverUrl;

        var updated = await ReadBookAsync(await Staff().PutAsync($"/api/admin/books/{created.Id}", Form(fields)));

        Assert.Equal(("Pataisytas", created.CoverUrl, true), (updated.Title, updated.CoverUrl, updated.CoverStored));
    }

    [Fact]
    public async Task Update_WithNewImage_ChangesTheCoverLink()
    {
        var created = await ReadBookAsync(await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync(), GoogleBooksFake.Png)));

        var updated = await ReadBookAsync(await Staff().PutAsync($"/api/admin/books/{created.Id}", Form(await ValidFieldsAsync(), GoogleBooksFake.Jpeg)));

        Assert.NotEqual(created.CoverUrl, updated.CoverUrl);
        Assert.Equal(GoogleBooksFake.Jpeg, await factory.CreateClient().GetByteArrayAsync(updated.CoverUrl));
    }

    [Fact]
    public async Task Update_FromStoredImageToOutsideLink_DropsTheImage()
    {
        var created = await ReadBookAsync(await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync(), GoogleBooksFake.Png)));
        var fields = await ValidFieldsAsync();
        fields["coverUrl"] = "https://covers.openlibrary.org/b/id/2-L.jpg";

        var updated = await ReadBookAsync(await Staff().PutAsync($"/api/admin/books/{created.Id}", Form(fields)));

        Assert.Equal(("https://covers.openlibrary.org/b/id/2-L.jpg", false), (updated.CoverUrl, updated.CoverStored));
        Assert.Equal(HttpStatusCode.NotFound, (await factory.CreateClient().GetAsync($"/api/books/{created.Id}/cover")).StatusCode);
    }

    [Fact]
    public async Task Update_UnknownBook_Returns404()
    {
        var response = await Staff().PutAsync("/api/admin/books/999999", Form(await ValidFieldsAsync()));

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.BookNotFound);
    }

    [Fact]
    public async Task Get_ReturnsTheFormData()
    {
        var created = await ReadBookAsync(await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync())));

        var book = await Staff().GetFromJsonAsync<AdminBookDto>($"/api/admin/books/{created.Id}", LibraryApiFactory.Json);

        Assert.Equal(created, book);
    }

    [Fact]
    public async Task Delete_BookWithoutCopies_RemovesIt()
    {
        var created = await ReadBookAsync(await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync())));

        var response = await Staff().DeleteAsync($"/api/admin/books/{created.Id}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Staff().GetAsync($"/api/admin/books/{created.Id}")).StatusCode);
    }

    [Fact]
    public async Task Delete_BookWithOnlyALostCopy_Returns409()
    {
        var book = await AddBookAsync(factory, copiesAtNorth: 1);
        await WithDbAsync(db => db.Copies.Where(c => c.BookId == book.BookId).ExecuteUpdateAsync(s => s.SetProperty(c => c.State, CopyState.Lost)));

        var response = await Staff().DeleteAsync($"/api/admin/books/{book.BookId}");

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.BookInUse);
        Assert.False((await Staff().GetFromJsonAsync<AdminBookDto>($"/api/admin/books/{book.BookId}", LibraryApiFactory.Json))!.CanDelete);
    }

    [Fact]
    public async Task Delete_BookLinkedFromTheWishlist_Returns409()
    {
        var created = await ReadBookAsync(await Staff().PostAsync("/api/admin/books", Form(await ValidFieldsAsync())));
        await WithDbAsync(async db =>
        {
            db.WishlistItems.Add(new WishlistItem { Title = "Laimėjo", Author = "A", Status = WishlistStatus.InLibrary, BookId = created.Id });
            return await db.SaveChangesAsync();
        });

        var response = await Staff().DeleteAsync($"/api/admin/books/{created.Id}");

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.BookInUse);
    }

    [Fact]
    public async Task Delete_CopyAddedAfterTheCheck_Returns409()
    {
        var book = await AddBookAsync(factory);
        using var scope = factory.Services.CreateScope();
        // Another librarian adds a copy between the check and the delete.
        scope.ServiceProvider.GetRequiredService<LibraryDbContext>().SavingChanges += (_, _) =>
        {
            using var other = factory.Services.CreateScope();
            var db = other.ServiceProvider.GetRequiredService<LibraryDbContext>();
            db.Copies.Add(new Copy { Code = CopyCode.NewCode(), BookId = book.BookId, BranchId = book.North });
            db.SaveChanges();
        };

        var result = await scope.ServiceProvider.GetRequiredService<IBookAdminService>().DeleteAsync(book.BookId, CancellationToken.None);

        Assert.Equal(new ServiceError(ErrorKind.Conflict, MessageKeys.BookInUse), result.Error);
    }

    [Fact]
    public async Task Create_AsReader_Returns403()
    {
        var response = await factory.CreateClientAs($"test-{Guid.NewGuid()}").PostAsync("/api/admin/books", Form(await ValidFieldsAsync()));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Delete_AsReader_Returns403()
    {
        var response = await factory.CreateClientAs($"test-{Guid.NewGuid()}").DeleteAsync("/api/admin/books/1");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private HttpClient Staff() => factory.CreateClientAs(Librarian);

    private async Task<Dictionary<string, string>> ValidFieldsAsync(string? isbn = null) => new()
    {
        ["title"] = $"Knyga {Guid.NewGuid():N}"[..14],
        ["author"] = "Autorius",
        ["isbn"] = isbn ?? GoogleBooksFake.NewIsbn(),
        ["language"] = "Lt",
        ["categoryId"] = $"{await AnyCategoryIdAsync()}",
        ["coverUrl"] = "https://example.com/cover.jpg",
    };

    private static MultipartFormDataContent Form(Dictionary<string, string> fields, byte[]? cover = null)
    {
        var form = new MultipartFormDataContent();
        foreach (var (name, value) in fields)
        {
            form.Add(new StringContent(value), name);
        }

        if (cover is not null)
        {
            var file = new ByteArrayContent(cover);
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "cover", "cover.png");
        }

        return form;
    }

    private static async Task<AdminBookDto> ReadBookAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<AdminBookDto>(LibraryApiFactory.Json))!;
    }

    private Task<int> AnyCategoryIdAsync() => WithDbAsync(db => db.Categories.Select(c => c.Id).FirstAsync());

    private Task<bool> BookWithIsbnExistsAsync(string isbn) => WithDbAsync(db => db.Books.AnyAsync(b => b.Isbn == isbn));

    private async Task<T> WithDbAsync<T>(Func<LibraryDbContext, Task<T>> action)
    {
        using var scope = factory.Services.CreateScope();
        return await action(scope.ServiceProvider.GetRequiredService<LibraryDbContext>());
    }
}
