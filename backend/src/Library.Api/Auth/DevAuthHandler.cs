using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

namespace Library.Api.Auth;

// Local runs and tests: trusts whoever the header names, so it is registered only in Development.
public class DevAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string SchemeName = "Dev";
    public const string HeaderName = "X-Dev-User";

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var externalId = Request.Headers[HeaderName].ToString();
        if (externalId.Length == 0)
        {
            return Task.FromResult(AuthenticateResult.NoResult());
        }

        // The same claims an Entra token carries, so everything after sign-in works the same way.
        Claim[] claims =
        [
            new(AuthClaims.ObjectId, externalId),
            new(AuthClaims.Name, externalId),
            new(AuthClaims.PreferredUsername, $"{externalId}@dev.local"),
        ];
        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, SchemeName));
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(principal, SchemeName)));
    }
}
