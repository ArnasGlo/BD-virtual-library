using Library.Api.Dtos;

namespace Library.Api.Services;

public interface ICopyAdminService
{
    Task<Result<List<StaffCopyDto>>> AddAsync(int bookId, int branchId, int count, CancellationToken ct);
    Task<Result> DeleteAsync(int copyId, CancellationToken ct);
    Task<Result> MarkFoundAsync(int copyId, CancellationToken ct);
}
