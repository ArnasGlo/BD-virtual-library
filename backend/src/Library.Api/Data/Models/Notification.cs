namespace Library.Api.Data.Models;

public class Notification
{
    public int Id { get; set; }
    public NotificationType Type { get; set; }

    // JSON with the ids the frontend needs to render the translated message (book, loan, due date...).
    public required string Data { get; set; }

    // Unique per event (e.g. "due-soon-7:loan:42"), so a job that runs twice doesn't notify twice.
    public required string DedupKey { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ReadAt { get; set; }
    public DateTimeOffset? EmailSentAt { get; set; }

    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
}
