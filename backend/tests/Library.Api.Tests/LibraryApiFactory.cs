using System.Text.Json;
using System.Text.Json.Serialization;
using Library.Api.Auth;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Testcontainers.PostgreSql;

namespace Library.Api.Tests;

// One Postgres container for the whole test run: starting one takes seconds, so it is shared through a collection.
public class LibraryApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    // Matches the API's JSON settings (enums as strings).
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:18-alpine").Build();

    // Signs in through the dev scheme. Tests that create users use a "test-" prefix, so seeded "dev-" users stay countable.
    public HttpClient CreateClientAs(string externalId)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Add(DevAuthHandler.HeaderName, externalId);
        return client;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.UseSetting("ConnectionStrings:Library", _postgres.GetConnectionString());

    public Task InitializeAsync() => _postgres.StartAsync();

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();
        await _postgres.DisposeAsync();
    }
}

[CollectionDefinition(Name)]
public class ApiCollection : ICollectionFixture<LibraryApiFactory>
{
    public const string Name = "Api";
}
