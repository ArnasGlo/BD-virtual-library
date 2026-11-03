namespace Library.Api.Data.Models;

public class VotingRound
{
    public int Id { get; set; }

    // First day of the calendar month the round covers.
    public DateOnly Month { get; set; }
    public DateTimeOffset? ClosedAt { get; set; }

    public int? WinnerItemId { get; set; }
    public WishlistItem? WinnerItem { get; set; }
}
