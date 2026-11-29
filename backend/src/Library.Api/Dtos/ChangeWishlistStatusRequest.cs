using System.ComponentModel.DataAnnotations;
using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// The target status, not "next": a double click then asks for the same move twice and the second one is refused.
public class ChangeWishlistStatusRequest : IValidatableObject
{
    [Required]
    public WishlistStatus? Status { get; set; }

    // The catalog book the bought copy belongs to; needed for InLibrary.
    public int? BookId { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Status == WishlistStatus.InLibrary && BookId is null)
        {
            yield return new ValidationResult("A book is needed to mark the item InLibrary.", [nameof(BookId)]);
        }
    }
}
