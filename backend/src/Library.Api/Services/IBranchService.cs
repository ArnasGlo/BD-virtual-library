using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IBranchService
{
    Task<List<BranchDto>> ListAsync(CancellationToken ct);
}
