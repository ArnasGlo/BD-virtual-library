using System.ComponentModel.DataAnnotations;

namespace Library.Api.Dtos;

public class AddCopiesRequest
{
    [Required]
    public int? BranchId { get; set; }

    // One label sheet holds 35, so 20 at a time is plenty and keeps a typo from making hundreds.
    [Required]
    [Range(1, 20)]
    public int? Count { get; set; }
}
