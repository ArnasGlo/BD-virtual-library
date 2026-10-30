using System.Net;

namespace Library.Api.Tests;

[Collection(ApiCollection.Name)]
public class HealthTests(LibraryApiFactory factory)
{
    [Fact]
    public async Task Health_IsHealthy_WhenDatabaseIsReachable()
    {
        var client = factory.CreateClient();

        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync());
    }
}
