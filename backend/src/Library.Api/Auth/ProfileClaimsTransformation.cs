using System.Security.Claims;
using Library.Api.Services;
using Microsoft.AspNetCore.Authentication;

namespace Library.Api.Auth;

// After sign-in: creates the profile on the first request and adds the role from the DB, because roles are managed in the app, not in Entra (D-005).
public class ProfileClaimsTransformation(IUserService users, IHttpContextAccessor httpContext) : IClaimsTransformation
{
    public async Task<ClaimsPrincipal> TransformAsync(ClaimsPrincipal principal)
    {
        // ASP.NET Core may call this more than once per request.
        if (principal.HasClaim(c => c.Type == AuthClaims.UserId))
        {
            return principal;
        }

        var externalId = principal.FindFirstValue(AuthClaims.ObjectId);
        if (externalId is null)
        {
            return principal;
        }

        var email = principal.FindFirstValue(AuthClaims.Email) ?? principal.FindFirstValue(AuthClaims.PreferredUsername) ?? "";
        var displayName = principal.FindFirstValue(AuthClaims.Name) ?? email;
        var ct = httpContext.HttpContext?.RequestAborted ?? CancellationToken.None;
        var profile = await users.GetOrCreateAsync(externalId, email, displayName, ct);

        var result = principal.Clone();
        result.AddIdentity(new ClaimsIdentity(
            [new(AuthClaims.UserId, profile.Id.ToString()), new(AuthClaims.Role, profile.Role.ToString())],
            authenticationType: "Profile"));
        return result;
    }
}
