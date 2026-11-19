using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Options;

namespace Library.Api.Tests;

[Collection(ApiCollection.Name)]
public class LibraryOptionsTests(LibraryApiFactory factory)
{
    [Fact]
    public void Startup_WithUnknownTimeZone_Fails()
    {
        // A typo must stop the deploy's health check, not break every reservation later.
        using var misconfigured = factory.WithWebHostBuilder(b => b.UseSetting("Library:TimeZone", "Europe/Vilnus"));

        var error = Assert.Throws<OptionsValidationException>(() => misconfigured.CreateClient());

        Assert.Contains("Library:TimeZone", error.Message);
    }
}
