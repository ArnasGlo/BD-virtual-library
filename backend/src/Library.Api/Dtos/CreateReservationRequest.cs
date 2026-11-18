using System.ComponentModel.DataAnnotations;

namespace Library.Api.Dtos;

public class CreateReservationRequest
{
    // Nullable so a missing field is a 400 from [Required], not a silent 0.
    [Required]
    public int? BookId { get; set; }

    [Required]
    public int? BranchId { get; set; }
}
