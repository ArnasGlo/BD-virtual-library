using System.ComponentModel.DataAnnotations;

namespace Library.Api.Dtos;

public class UserQuery : PageQuery
{
    // Part of the display name or email, case-insensitive.
    [MaxLength(200)]
    public string? Search { get; set; }
}
