using Library.Api.Dtos;

namespace Library.Api.Services;

// Codes come as scanned or typed; the service normalises them.
public interface ILoanService
{
    Task<Result<CopyScanDto>> ScanAsync(Guid userId, string code, CancellationToken ct);
    Task<Result<LoanDto>> BorrowAsync(Guid userId, string code, CancellationToken ct);
    Task<Result<LoanDto>> ReturnAsync(Guid userId, string code, CancellationToken ct);
    Task<Result<MyLoanDto>> ExtendAsync(Guid userId, int loanId, CancellationToken ct);
    Task<List<MyLoanDto>> GetMineAsync(Guid userId, CancellationToken ct);

    // Staff only (the controller enforces the role).
    Task<Result> ConfirmReturnAsync(Guid librarianId, string code, CancellationToken ct);
    Task<List<PendingReturnDto>> GetPendingAsync(CancellationToken ct);
    Task<List<OverdueLoanDto>> GetOverdueAsync(CancellationToken ct);
    Task<Result> MarkLostAsync(int loanId, CancellationToken ct);

    // Background job: a borrowed copy whose loan is past its due date becomes Overdue. Returns how many changed.
    Task<int> MarkOverdueAsync(CancellationToken ct);
}
