using System.Security.Claims;

namespace Library.Api.Auth;

// Entra ID claim names (inbound claim mapping is off), plus the claims the app adds from the user profile.
public static class AuthClaims
{
    public const string ObjectId = "oid";
    public const string Name = "name";
    public const string PreferredUsername = "preferred_username";
    public const string Email = "email";

    public const string UserId = "app_user_id";
    public const string Role = ClaimTypes.Role;
}
