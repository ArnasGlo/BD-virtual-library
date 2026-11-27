namespace Library.Api.Services;

public class GoogleBooksOptions
{
    public const string SectionName = "GoogleBooks";

    // Optional: without it Google allows only a small anonymous quota. A secret: user-secrets locally,
    // the GoogleBooks__ApiKey environment variable when deployed.
    public string? ApiKey { get; set; }
}
