using Library.Api.Data.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;

namespace Library.Api.Auth;

public static class AuthServiceCollectionExtensions
{
    public static IServiceCollection AddLibraryAuth(this IServiceCollection services, IHostEnvironment environment)
    {
        var authentication = services.AddAuthentication(DevAuthHandler.SchemeName);
        if (environment.IsDevelopment())
        {
            authentication.AddScheme<AuthenticationSchemeOptions, DevAuthHandler>(DevAuthHandler.SchemeName, null);
        }

        services.AddHttpContextAccessor();
        services.AddScoped<IClaimsTransformation, ProfileClaimsTransformation>();

        // Every endpoint needs a signed-in user with a profile unless it opts out with AllowAnonymous.
        var signedIn = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().RequireClaim(AuthClaims.UserId).Build();
        services.AddAuthorizationBuilder()
            .SetDefaultPolicy(signedIn)
            .SetFallbackPolicy(signedIn)
            .AddPolicy(Policies.Admin, policy => policy.RequireRole(nameof(UserRole.Admin)));

        return services;
    }
}
