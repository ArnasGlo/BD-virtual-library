namespace Library.Api.Data.Models;

public class Loan
{
    public int Id { get; set; }
    public DateTimeOffset BorrowedAt { get; set; }
    public DateTimeOffset DueAt { get; set; }
    public int ExtensionCount { get; set; }
    public DateTimeOffset? ReturnedAt { get; set; }
    public DateTimeOffset? ConfirmedAt { get; set; }
    public LoanStatus Status { get; set; } = LoanStatus.Active;

    public int CopyId { get; set; }
    public Copy Copy { get; set; } = null!;

    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid? ConfirmedById { get; set; }
    public User? ConfirmedBy { get; set; }
}
