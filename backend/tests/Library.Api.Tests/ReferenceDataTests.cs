using System.Net;
using System.Net.Http.Json;
using Library.Api.Dtos;

namespace Library.Api.Tests;

[Collection(ApiCollection.Name)]
public class ReferenceDataTests(LibraryApiFactory factory)
{
    [Fact]
    public async Task ListCategories_ReturnsSeededCategoriesInBothLanguages()
    {
        var categories = await factory.CreateClientAs("dev-student-1")
            .GetFromJsonAsync<List<CategoryDto>>("/api/categories", LibraryApiFactory.Json);

        Assert.Equal(12, categories!.Count);
        Assert.Contains(categories, c => c is { NameLt: "Lietuvių literatūra", NameEn: "Lithuanian literature" });
    }

    [Fact]
    public async Task ListBranches_ReturnsSeededBranchesWithAddresses()
    {
        var branches = await factory.CreateClientAs("dev-student-1")
            .GetFromJsonAsync<List<BranchDto>>("/api/branches", LibraryApiFactory.Json);

        Assert.Equal(8, branches!.Count);
        Assert.Contains(branches, b => b is { NameLt: "Statybos fakulteto biblioteka", Address: "Antakalnio g. 54, Vilnius" });
    }

    [Theory]
    [InlineData("/api/categories")]
    [InlineData("/api/branches")]
    public async Task List_WhenAnonymous_Returns401(string path)
    {
        var response = await factory.CreateClient().GetAsync(path);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
