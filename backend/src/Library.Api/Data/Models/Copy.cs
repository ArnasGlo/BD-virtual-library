namespace Library.Api.Data.Models;

public class Copy
{
    public int Id { get; set; }

    // Printed in the QR label; random so one code can't be guessed from another.
    public required string Code { get; set; }
    public CopyState State { get; set; } = CopyState.Available;

    // Postgres xmin: of two simultaneous borrows of the same copy, only one can win.
    public uint Version { get; set; }

    public int BookId { get; set; }
    public Book Book { get; set; } = null!;

    public int BranchId { get; set; }
    public Branch Branch { get; set; } = null!;
}
