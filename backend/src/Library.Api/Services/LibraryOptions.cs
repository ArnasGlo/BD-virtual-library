using System.ComponentModel.DataAnnotations;

namespace Library.Api.Services;

// Library rules that are design choices rather than code, so they change in config.
public class LibraryOptions
{
    public const string SectionName = "Library";

    // Deadlines and calendar months follow the library's clock, not UTC.
    [Required]
    public string TimeZone { get; set; } = "";

    // Loans + active reservations + queue entries together.
    [Range(1, 50)]
    public int HoldLimit { get; set; }

    // Counted after the reservation day.
    [Range(1, 10)]
    public int PickupWorkingDays { get; set; }
}
