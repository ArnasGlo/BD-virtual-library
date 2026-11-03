using System.Security.Claims;
using Library.Api.Services;
using Microsoft.AspNetCore.Authentication;

namespace Library.Api.Auth;

// After sign-in: creates the profile on the first request and adds the role from the DB, because roles are managed in the app, not in Entra (D-005).
public class ProfileClaimsTransformation(IUserService users, IHttpContextAccessor httpContext) : IClaimsTransformation
{
    private const string ProfileAuthenticationType = "Profile";

    public async Task<ClaimsPrincipal> TransformAsync(ClaimsPrincipal principal)
    {
        // ASP.NET Core may call this more than once per request.
        if (principal.Identities.Any(i => i.AuthenticationType == ProfileAuthenticationType))
        {
            return principal;
        }

        // Only the profile identity added below may carry the user id and role, never the incoming token.
        var result = principal.Clone();
        foreach (var identity in result.Identities)
        {
            foreach (var claim in identity.FindAll(c => c.Type is AuthClaims.UserId or AuthClaims.Role).ToList())
            {
                identity.RemoveClaim(claim);
            }
        }

        var externalId = result.FindFirstValue(AuthClaims.ObjectId);
        if (externalId is null)
        {
            return result;
        }

        var email = result.FindFirstValue(AuthClaims.Email) ?? result.FindFirstValue(AuthClaims.PreferredUsername) ?? "";
        var displayName = result.FindFirstValue(AuthClaims.Name) ?? email;
        var ct = httpContext.HttpContext?.RequestAborted ?? CancellationToken.None;
        var profile = await users.GetOrCreateAsync(externalId, email, displayName, ct);

        result.AddIdentity(new ClaimsIdentity(
            [new(AuthClaims.UserId, profile.Id.ToString()), new(AuthClaims.Role, profile.Role.ToString())],
            ProfileAuthenticationType));
        return result;
    }
}
