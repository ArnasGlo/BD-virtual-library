namespace Library.Api.Data.Models;

// Deleted when the person is served, leaves or is skipped; CreatedAt gives the FIFO order.
public class QueueEntry
{
    public int Id { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public int BookId { get; set; }
    public Book Book { get; set; } = null!;

    public int BranchId { get; set; }
    public Branch Branch { get; set; } = null!;

    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
}
