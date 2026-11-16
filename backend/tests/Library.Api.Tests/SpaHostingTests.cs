using System.Net;
using Library.Api.Auth;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Library.Api.Tests;

// The deployed API also serves the built React app from wwwroot (one origin, no CORS).
[Collection(ApiCollection.Name)]
public sealed class SpaHostingTests : IDisposable
{
    private const string IndexHtml = "<!doctype html><title>VIKO Library test</title>";

    private readonly string _webRoot = Directory.CreateTempSubdirectory("viko-wwwroot-").FullName;
    private readonly WebApplicationFactory<Program> _app;

    public SpaHostingTests(LibraryApiFactory factory)
    {
        File.WriteAllText(Path.Combine(_webRoot, "index.html"), IndexHtml);
        Directory.CreateDirectory(Path.Combine(_webRoot, "assets"));
        File.WriteAllText(Path.Combine(_webRoot, "assets", "app.js"), "console.log(1)");
        _app = factory.WithWebHostBuilder(builder => builder.UseSetting(WebHostDefaults.WebRootKey, _webRoot));
    }

    [Theory]
    [InlineData("/")]
    [InlineData("/books/7")]
    public async Task ClientRoute_WithoutSignIn_GetsTheReactApp(string path)
    {
        var response = await _app.CreateClient().GetAsync(path);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("text/html", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(IndexHtml, await response.Content.ReadAsStringAsync());
        Assert.True(response.Headers.CacheControl?.NoCache);
    }

    [Fact]
    public async Task BuiltAsset_IsServed()
    {
        var response = await _app.CreateClient().GetAsync("/assets/app.js");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("console.log(1)", await response.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData("/api/nope", false)]
    [InlineData("/api", false)]
    [InlineData("/api/nope", true)]
    public async Task UnknownApiPath_IsNotFound_NotTheReactApp(string path, bool signedIn)
    {
        var client = _app.CreateClient();
        if (signedIn)
        {
            client.DefaultRequestHeaders.Add(DevAuthHandler.HeaderName, "dev-student-1");
        }

        var response = await client.GetAsync(path);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    public void Dispose()
    {
        _app.Dispose();
        Directory.Delete(_webRoot, recursive: true);
    }
}
