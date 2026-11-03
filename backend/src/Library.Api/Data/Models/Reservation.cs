namespace Library.Api.Data.Models;

public class Reservation
{
    public int Id { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public ReservationStatus Status { get; set; } = ReservationStatus.Active;

    public int CopyId { get; set; }
    public Copy Copy { get; set; } = null!;

    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
}
