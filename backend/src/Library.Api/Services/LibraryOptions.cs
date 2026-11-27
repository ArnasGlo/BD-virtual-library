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

    // Calendar days from the moment of borrowing.
    [Range(1, 365)]
    public int LoanDays { get; set; }

    // Calendar days added to the current due date.
    [Range(1, 90)]
    public int ExtensionDays { get; set; }

    [Range(0, 10)]
    public int MaxExtensions { get; set; }

    // A return not confirmed within this many calendar days is a mismatch.
    [Range(1, 30)]
    public int MismatchDays { get; set; }
}
