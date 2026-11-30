using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IDashboardService
{
    Task<DashboardDto> GetAsync(Guid userId, bool isStaff, CancellationToken ct);
}
