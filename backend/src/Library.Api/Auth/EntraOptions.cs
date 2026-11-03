using System.ComponentModel.DataAnnotations;

namespace Library.Api.Auth;

// Public identifiers from the Entra app registrations (no secrets), so they live in appsettings.json.
public class EntraOptions
{
    public const string SectionName = "Entra";
    public const string SchemeName = "Entra";
    public const string RequiredScope = "access_as_user";

    // The Library API registration; tokens must be issued for it (aud).
    [Required]
    public string ClientId { get; set; } = "";

    // Multi-tenant app: only these tenants (own + VIKO) may sign in; any other organization gets 401.
    [MinLength(1)]
    public string[] AllowedTenantIds { get; set; } = [];
}
