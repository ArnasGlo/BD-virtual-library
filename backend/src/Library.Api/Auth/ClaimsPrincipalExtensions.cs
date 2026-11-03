using System.Security.Claims;

namespace Library.Api.Auth;

public static class ClaimsPrincipalExtensions
{
    // The authorization policies require this claim, so inside a controller action it is always there.
    public static Guid GetUserId(this ClaimsPrincipal principal) =>
        Guid.Parse(principal.FindFirstValue(AuthClaims.UserId)
            ?? throw new InvalidOperationException("The signed-in user has no profile id."));
}
