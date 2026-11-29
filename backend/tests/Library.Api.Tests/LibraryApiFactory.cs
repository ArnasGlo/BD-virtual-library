using System.Text.Json;
using System.Text.Json.Serialization;
using Library.Api.Auth;
using Library.Api.Data;
using Library.Api.Jobs;
using Library.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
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

    public const string TestGoogleBooksKey = "test-google-books-key";

    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:18-alpine").Build();

    public GoogleBooksFake GoogleBooks { get; } = new();

    // Signs in through the dev scheme. Tests that create users use a "test-" prefix, so seeded "dev-" users stay countable.
    public HttpClient CreateClientAs(string externalId)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Add(DevAuthHandler.HeaderName, externalId);
        return client;
    }

    // A second, empty database in the same container, for tests that need a fresh start.
    public LibraryDbContext CreateEmptyDatabase(string name)
    {
        var connectionString = new NpgsqlConnectionStringBuilder(_postgres.GetConnectionString()) { Database = name }.ConnectionString;
        return new LibraryDbContext(new DbContextOptionsBuilder<LibraryDbContext>().UseNpgsql(connectionString).Options);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:Library", _postgres.GetConnectionString());
        // A made-up key, so the tests never pick up the real one from user-secrets.
        builder.UseSetting("GoogleBooks:ApiKey", TestGoogleBooksKey);
        builder.ConfigureTestServices(services =>
        {
            // No background jobs changing data mid-test; tests call ExpireAndPromoteAsync and CloseDueRoundsAsync themselves.
            services.Remove(services.Single(d => d.ImplementationType == typeof(ReservationSweepJob)));
            services.Remove(services.Single(d => d.ImplementationType == typeof(VotingRoundJob)));
            services.AddHttpClient<IGoogleBooksClient, GoogleBooksClient>().ConfigurePrimaryHttpMessageHandler(GoogleBooks.CreateHandler);
        });
    }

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
