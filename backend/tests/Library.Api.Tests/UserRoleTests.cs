using System.Net;
using System.Net.Http.Json;
using System.Text;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Tests;

[Collection(ApiCollection.Name)]
public class UserRoleTests(LibraryApiFactory factory)
{
    private const string Admin = "dev-admin-1";

    [Theory]
    [InlineData("dev-student-1")]
    [InlineData("dev-librarian-1")]
    public async Task ListUsers_AsNonAdmin_Returns403(string externalId)
    {
        var response = await factory.CreateClientAs(externalId).GetAsync("/api/users");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task ListUsers_AsAdmin_FindsUserByPartOfName()
    {
        var externalId = $"test-{Guid.NewGuid()}";
        await factory.CreateClientAs(externalId).GetMeAsync();

        var page = await factory.CreateClientAs(Admin)
            .GetFromJsonAsync<PagedResultDto<UserDto>>($"/api/users?search={externalId[5..18].ToUpperInvariant()}", LibraryApiFactory.Json);

        var user = Assert.Single(page!.Items);
        Assert.Equal(externalId, user.DisplayName);
        Assert.Equal(1, page.TotalCount);
    }

    [Fact]
    public async Task ListUsers_SearchWithWildcard_MatchesItLiterally()
    {
        var page = await factory.CreateClientAs(Admin)
            .GetFromJsonAsync<PagedResultDto<UserDto>>("/api/users?search=%25", LibraryApiFactory.Json);

        Assert.Empty(page!.Items);
    }

    [Theory]
    [InlineData("pageSize=101")]
    [InlineData("page=0")]
    [InlineData("page=2147483647")]
    public async Task ListUsers_WithBadPaging_Returns400(string query)
    {
        var response = await factory.CreateClientAs(Admin).GetAsync($"/api/users?{query}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task UpdateRole_AsAdmin_TakesEffectOnTheUsersNextRequest()
    {
        var user = factory.CreateClientAs($"test-{Guid.NewGuid()}");
        var before = await user.GetMeAsync();

        var response = await factory.CreateClientAs(Admin).PutAsJsonAsync(
            $"/api/users/{before.Id}/role", new { role = "Librarian" });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(UserRole.Librarian, (await user.GetMeAsync()).Role);
    }

    [Fact]
    public async Task UpdateRole_AsStudent_Returns403()
    {
        var student = factory.CreateClientAs("dev-student-1");
        var me = await student.GetMeAsync();

        var response = await student.PutAsJsonAsync($"/api/users/{me.Id}/role", new { role = "Admin" });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task UpdateRole_OfOwnAccount_Returns409SoTheLastAdminStays()
    {
        var admin = factory.CreateClientAs(Admin);
        var me = await admin.GetMeAsync();

        var response = await admin.PutAsJsonAsync($"/api/users/{me.Id}/role", new { role = "Student" });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal("users.cannotChangeOwnRole", problem!.Detail);
        Assert.Equal(UserRole.Admin, (await admin.GetMeAsync()).Role);
    }

    [Fact]
    public async Task UpdateRole_OfUnknownUser_Returns404()
    {
        var response = await factory.CreateClientAs(Admin).PutAsJsonAsync(
            $"/api/users/{Guid.NewGuid()}/role", new { role = "Librarian" });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Theory]
    [InlineData("""{ "role": "Boss" }""")]
    [InlineData("""{ "role": 7 }""")]
    [InlineData("""{ "role": "Librarian, Admin" }""")]
    [InlineData("{}")]
    public async Task UpdateRole_WithInvalidRole_Returns400(string body)
    {
        var user = await factory.CreateClientAs($"test-{Guid.NewGuid()}").GetMeAsync();

        var response = await factory.CreateClientAs(Admin).PutAsync(
            $"/api/users/{user.Id}/role", new StringContent(body, Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
