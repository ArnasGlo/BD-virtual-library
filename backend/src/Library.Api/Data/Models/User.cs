namespace Library.Api.Data.Models;

public class User
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    // Entra ID object id; the profile is created on first sign-in.
    public required string ExternalId { get; set; }
    public required string Email { get; set; }
    public required string DisplayName { get; set; }
    public UserRole Role { get; set; } = UserRole.Student;
    public DateTimeOffset CreatedAt { get; set; }
}
