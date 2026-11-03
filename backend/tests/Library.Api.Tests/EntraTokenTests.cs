using System.Net;
using System.Net.Http.Headers;
using Library.Api.Auth;
using Library.Api.Data.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace Library.Api.Tests;

// Real Entra validation rules (allow-listed issuers, audience, scope), with a test signing key instead of Microsoft's.
[Collection(ApiCollection.Name)]
public class EntraTokenTests(LibraryApiFactory factory)
{
    // From appsettings.json: the API client id and the two allowed tenants (own + VIKO).
    private const string ApiClientId = "7bff0b83-168c-4029-9d66-93e168fa91f1";
    private const string VikoTenantId = "43864a51-470c-4314-a939-57bf31cb1138";

    private static readonly SymmetricSecurityKey _signingKey = new(Guid.NewGuid().ToByteArray().Concat(Guid.NewGuid().ToByteArray()).ToArray());

    [Fact]
    public async Task Token_FromAllowedTenantWithScope_SignsInAndCreatesProfile()
    {
        var client = CreateClientWithToken(NewToken());

        var me = await client.GetMeAsync();

        Assert.Equal(UserRole.Student, me.Role);
        Assert.Equal("Test Student", me.DisplayName);
        Assert.Equal("test.student@stud.viko.lt", me.Email);
    }

    [Fact]
    public async Task Token_FromTenantNotOnAllowList_Returns401()
    {
        var response = await CreateClientWithToken(NewToken(tenantId: Guid.NewGuid().ToString())).GetAsync("/api/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Token_WithoutApiScope_Returns401()
    {
        var response = await CreateClientWithToken(NewToken(scope: null)).GetAsync("/api/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Token_ForAnotherApi_Returns401()
    {
        var response = await CreateClientWithToken(NewToken(audience: Guid.NewGuid().ToString())).GetAsync("/api/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Token_CarryingAppClaims_GetsOnlyItsOwnProfile()
    {
        var admin = await factory.CreateClientAs("dev-admin-1").GetMeAsync();
        var client = CreateClientWithToken(NewToken(extraClaims: new()
        {
            [AuthClaims.UserId] = admin.Id.ToString(),
            [AuthClaims.Role] = "Admin",
        }));

        var me = await client.GetMeAsync();
        var users = await client.GetAsync("/api/users");

        Assert.NotEqual(admin.Id, me.Id);
        Assert.Equal(UserRole.Student, me.Role);
        Assert.Equal(HttpStatusCode.Forbidden, users.StatusCode);
    }

    [Fact]
    public async Task DevHeader_InProduction_IsIgnored()
    {
        var client = factory.WithWebHostBuilder(builder => builder.UseEnvironment("Production")).CreateClient();
        client.DefaultRequestHeaders.Add(DevAuthHandler.HeaderName, "dev-admin-1");

        var response = await client.GetAsync("/api/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private HttpClient CreateClientWithToken(string token)
    {
        var client = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.PostConfigure<JwtBearerOptions>(EntraOptions.SchemeName, options =>
            {
                // Same metadata shape as Microsoft's "organizations" endpoint, without the network call.
                var configuration = new OpenIdConnectConfiguration { Issuer = "https://login.microsoftonline.com/{tenantid}/v2.0" };
                configuration.SigningKeys.Add(_signingKey);
                options.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(configuration);
            }))).CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static string NewToken(
        string tenantId = VikoTenantId,
        string? scope = EntraOptions.RequiredScope,
        string audience = ApiClientId,
        Dictionary<string, object>? extraClaims = null)
    {
        var claims = new Dictionary<string, object>
        {
            [AuthClaims.ObjectId] = Guid.NewGuid().ToString(),
            ["tid"] = tenantId,
            [AuthClaims.Name] = "Test Student",
            [AuthClaims.PreferredUsername] = "test.student@stud.viko.lt",
        };
        if (scope is not null)
        {
            claims["scp"] = scope;
        }

        foreach (var (type, value) in extraClaims ?? [])
        {
            claims[type] = value;
        }

        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = $"https://login.microsoftonline.com/{tenantId}/v2.0",
            Audience = audience,
            Claims = claims,
            Expires = DateTime.UtcNow.AddMinutes(10),
            SigningCredentials = new SigningCredentials(_signingKey, SecurityAlgorithms.HmacSha256),
        });
    }
}
