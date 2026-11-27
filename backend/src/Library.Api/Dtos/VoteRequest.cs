using System.ComponentModel.DataAnnotations;

namespace Library.Api.Dtos;

public class VoteRequest
{
    // Nullable so a missing field is a 400 from [Required], not a silent 0.
    [Required]
    public int? WishlistItemId { get; set; }
}
