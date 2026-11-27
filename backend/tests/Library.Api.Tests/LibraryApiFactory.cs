using System.Text.Json;
using System.Text.Json.Serialization;
using Library.Api.Auth;
using Library.Api.Data;
using Library.Api.Jobs;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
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

    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:18-alpine").Build();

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
        // No background jobs changing data mid-test; tests call ExpireAndPromoteAsync and CloseDueRoundsAsync themselves.
        builder.ConfigureTestServices(services =>
        {
            services.Remove(services.Single(d => d.ImplementationType == typeof(ReservationSweepJob)));
            services.Remove(services.Single(d => d.ImplementationType == typeof(VotingRoundJob)));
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
