namespace Library.Api.Data.Models;

public class Vote
{
    public int Id { get; set; }
    public DateTimeOffset CastAt { get; set; }

    public int RoundId { get; set; }
    public VotingRound Round { get; set; } = null!;

    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public int WishlistItemId { get; set; }
    public WishlistItem WishlistItem { get; set; } = null!;
}
