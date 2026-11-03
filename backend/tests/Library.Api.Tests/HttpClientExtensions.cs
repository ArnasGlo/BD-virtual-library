using System.Net;
using System.Net.Http.Json;
using Library.Api.Dtos;

namespace Library.Api.Tests;

public static class HttpClientExtensions
{
    public static async Task<UserDto> GetMeAsync(this HttpClient client)
    {
        var response = await client.GetAsync("/api/me");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<UserDto>(LibraryApiFactory.Json))!;
    }
}
