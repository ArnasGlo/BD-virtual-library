using System.Net;
using System.Net.Http.Json;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Library.Api.Tests;

[Collection(ApiCollection.Name)]
public class AuthTests(LibraryApiFactory factory)
{
    [Fact]
    public async Task Me_WithoutSignIn_Returns401()
    {
        var response = await factory.CreateClient().GetAsync("/api/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("dev-student-1", "Ieva Kazlauskaitė", UserRole.Student)]
    [InlineData("dev-librarian-1", "Rasa Vaitkienė", UserRole.Librarian)]
    [InlineData("dev-admin-1", "Tomas Stankevičius", UserRole.Admin)]
    public async Task Me_AsSeededUser_ReturnsProfileWithRoleFromDatabase(string externalId, string name, UserRole role)
    {
        var me = await GetMeAsync(factory.CreateClientAs(externalId));

        Assert.Equal(name, me.DisplayName);
        Assert.Equal(role, me.Role);
    }

    [Fact]
    public async Task Me_OnFirstSignIn_CreatesStudentProfileOnce()
    {
        var externalId = NewExternalId();
        var client = factory.CreateClientAs(externalId);

        var first = await GetMeAsync(client);
        var second = await GetMeAsync(client);

        Assert.Equal(UserRole.Student, first.Role);
        Assert.Equal($"{externalId}@dev.local", first.Email);
        Assert.Equal(first.Id, second.Id);
        Assert.Equal(1, await CountUsersAsync(externalId));
    }

    [Fact]
    public async Task Me_ParallelFirstSignIns_CreateOneProfile()
    {
        var externalId = NewExternalId();

        var profiles = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => GetMeAsync(factory.CreateClientAs(externalId))));

        Assert.Single(profiles.Select(p => p.Id).Distinct());
        Assert.Equal(1, await CountUsersAsync(externalId));
    }

    private static string NewExternalId() => $"test-{Guid.NewGuid()}";

    private static async Task<MeDto> GetMeAsync(HttpClient client)
    {
        var response = await client.GetAsync("/api/me");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<MeDto>(LibraryApiFactory.Json))!;
    }

    private async Task<int> CountUsersAsync(string externalId)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        return await db.Users.CountAsync(u => u.ExternalId == externalId);
    }
}
