using System.Security.Claims;
using Library.Api.Data.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;

namespace Library.Api.Auth;

public static class AuthServiceCollectionExtensions
{
    private const string DevOrEntraScheme = "DevOrEntra";
    private const string ScopeClaim = "scp";

    public static IServiceCollection AddLibraryAuth(this IServiceCollection services, IHostEnvironment environment)
    {
        services.AddOptions<EntraOptions>()
            .BindConfiguration(EntraOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        var authentication = services
            .AddAuthentication(environment.IsDevelopment() ? DevOrEntraScheme : EntraOptions.SchemeName)
            .AddJwtBearer(EntraOptions.SchemeName);
        services.AddOptions<JwtBearerOptions>(EntraOptions.SchemeName).Configure<IOptions<EntraOptions>>(ConfigureEntra);

        // Outside Development the dev scheme doesn't exist, so the header is ignored.
        if (environment.IsDevelopment())
        {
            authentication
                .AddScheme<AuthenticationSchemeOptions, DevAuthHandler>(DevAuthHandler.SchemeName, null)
                .AddPolicyScheme(DevOrEntraScheme, null, options => options.ForwardDefaultSelector = context =>
                    context.Request.Headers.ContainsKey(DevAuthHandler.HeaderName) ? DevAuthHandler.SchemeName : EntraOptions.SchemeName);
        }

        services.AddHttpContextAccessor();
        services.AddScoped<IClaimsTransformation, ProfileClaimsTransformation>();

        // Every endpoint needs a signed-in user with a profile unless it opts out with AllowAnonymous.
        var signedIn = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().RequireClaim(AuthClaims.UserId).Build();
        services.AddAuthorizationBuilder()
            .SetDefaultPolicy(signedIn)
            .SetFallbackPolicy(signedIn)
            .AddPolicy(Policies.Admin, policy => policy.RequireRole(nameof(UserRole.Admin)))
            .AddPolicy(Policies.Librarian, policy => policy.RequireRole(nameof(UserRole.Librarian), nameof(UserRole.Admin)));

        return services;
    }

    private static void ConfigureEntra(JwtBearerOptions jwt, IOptions<EntraOptions> options)
    {
        var entra = options.Value;

        // Multi-tenant metadata (signing keys); the allow-list below decides which tenants are accepted.
        jwt.Authority = "https://login.microsoftonline.com/organizations/v2.0";
        jwt.Audience = entra.ClientId;
        jwt.MapInboundClaims = false;
        jwt.TokenValidationParameters.ValidIssuers =
            entra.AllowedTenantIds.Select(tenantId => $"https://login.microsoftonline.com/{tenantId}/v2.0").ToArray();

        // A token without the user scope is an app-only token or one meant for something else.
        jwt.Events = new JwtBearerEvents
        {
            OnTokenValidated = context =>
            {
                var scopes = context.Principal?.FindFirstValue(ScopeClaim)?.Split(' ') ?? [];
                if (!scopes.Contains(EntraOptions.RequiredScope))
                {
                    context.Fail($"Token lacks the '{EntraOptions.RequiredScope}' scope.");
                }

                return Task.CompletedTask;
            },
        };
    }
}
