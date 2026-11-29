using System.Net;
using System.Net.Http.Json;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.Extensions.DependencyInjection;
using static Library.Api.Tests.TestData;

namespace Library.Api.Tests;

// Own database (not the catalog's), so new categories don't change the counts the reference data tests check.
[Collection(ReservationsCollection.Name)]
public class CategoryAdminTests(ReservationApiFactory factory)
{
    private const string Librarian = "dev-librarian-1";

    [Fact]
    public async Task Create_AddsTheCategoryForTheBookForm()
    {
        var name = Unique("Detektyvai");

        var created = await CreateOkAsync(name, $"{name} EN");

        Assert.Equal((name, $"{name} EN", 0), (created.NameLt, created.NameEn, created.BookCount));
        var all = await Staff().GetFromJsonAsync<List<CategoryDto>>("/api/categories", LibraryApiFactory.Json);
        Assert.Contains(all!, c => c.Id == created.Id);
    }

    [Fact]
    public async Task Create_TrimsTheNames()
    {
        var name = Unique("Poezija");

        var created = await CreateOkAsync($"  {name} ", $" {name} EN  ");

        Assert.Equal((name, $"{name} EN"), (created.NameLt, created.NameEn));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Create_NameTakenInAnyCase_Returns409(bool sameLtName)
    {
        var name = Unique("Romanai");
        await CreateOkAsync(name, $"{name} EN");

        var response = await Staff().PostAsJsonAsync("/api/admin/categories", sameLtName
            ? new { NameLt = name.ToUpperInvariant(), NameEn = Unique("Other") }
            : new { NameLt = Unique("Kita"), NameEn = $"{name} en".ToLowerInvariant() });

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.CategoryNameTaken);
    }

    [Fact]
    public async Task Create_EmptyName_Returns400()
    {
        var response = await Staff().PostAsJsonAsync("/api/admin/categories", new { NameLt = "", NameEn = "x" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Update_RenamesIt_AndKeepingItsOwnNameIsFine()
    {
        var name = Unique("Esė");
        var created = await CreateOkAsync(name, $"{name} EN");

        var response = await Staff().PutAsJsonAsync($"/api/admin/categories/{created.Id}", new { NameLt = name, NameEn = $"{name} Essays" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var updated = (await response.Content.ReadFromJsonAsync<AdminCategoryDto>(LibraryApiFactory.Json))!;
        Assert.Equal($"{name} Essays", updated.NameEn);
    }

    [Fact]
    public async Task Update_UnknownCategory_Returns404()
    {
        var response = await Staff().PutAsJsonAsync("/api/admin/categories/999999", new { NameLt = Unique("A"), NameEn = Unique("B") });

        await AssertProblemAsync(response, HttpStatusCode.NotFound, MessageKeys.CategoryNotFound);
    }

    [Fact]
    public async Task List_CountsTheBooksInEachCategory()
    {
        var book = await AddBookAsync(factory);
        var details = await Staff().GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);

        var categories = await Staff().GetFromJsonAsync<List<AdminCategoryDto>>("/api/admin/categories", LibraryApiFactory.Json);

        Assert.True(categories!.Single(c => c.Id == details!.Category.Id).BookCount >= 1);
    }

    [Fact]
    public async Task Delete_UnusedCategory_RemovesIt()
    {
        var created = await CreateOkAsync(Unique("Trinama"), Unique("Deleted"));

        var response = await Staff().DeleteAsync($"/api/admin/categories/{created.Id}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var all = await Staff().GetFromJsonAsync<List<CategoryDto>>("/api/categories", LibraryApiFactory.Json);
        Assert.DoesNotContain(all!, c => c.Id == created.Id);
    }

    [Fact]
    public async Task Delete_CategoryWithBooks_Returns409()
    {
        var book = await AddBookAsync(factory);
        var details = await Staff().GetFromJsonAsync<BookDetailsDto>($"/api/books/{book.BookId}", LibraryApiFactory.Json);

        var response = await Staff().DeleteAsync($"/api/admin/categories/{details!.Category.Id}");

        await AssertProblemAsync(response, HttpStatusCode.Conflict, MessageKeys.CategoryInUse);
    }

    [Fact]
    public async Task Delete_BookAddedAfterTheCheck_Returns409()
    {
        var created = await CreateOkAsync(Unique("Lenktynės"), Unique("Race"));
        using var scope = factory.Services.CreateScope();
        // Another librarian saves a book in this category between the check and the delete.
        scope.ServiceProvider.GetRequiredService<LibraryDbContext>().SavingChanges += (_, _) =>
        {
            using var other = factory.Services.CreateScope();
            var db = other.ServiceProvider.GetRequiredService<LibraryDbContext>();
            db.Books.Add(new Book { Title = "Nauja", Author = "A", Language = BookLanguage.Lt, CoverUrl = "https://example.com/c.jpg", CategoryId = created.Id });
            db.SaveChanges();
        };

        var result = await scope.ServiceProvider.GetRequiredService<ICategoryService>().DeleteAsync(created.Id, CancellationToken.None);

        Assert.Equal(new ServiceError(ErrorKind.Conflict, MessageKeys.CategoryInUse), result.Error);
    }

    [Theory]
    [InlineData("GET")]
    [InlineData("POST")]
    public async Task Categories_AsReader_Returns403(string method)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), "/api/admin/categories") { Content = JsonContent.Create(new { NameLt = "A", NameEn = "B" }) };

        var response = await factory.CreateClientAs($"test-{Guid.NewGuid()}").SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private HttpClient Staff() => factory.CreateClientAs(Librarian);

    private static string Unique(string name) => $"{name} {Guid.NewGuid():N}"[..(name.Length + 9)];

    private async Task<AdminCategoryDto> CreateOkAsync(string nameLt, string nameEn)
    {
        var response = await Staff().PostAsJsonAsync("/api/admin/categories", new { NameLt = nameLt, NameEn = nameEn });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<AdminCategoryDto>(LibraryApiFactory.Json))!;
    }
}
