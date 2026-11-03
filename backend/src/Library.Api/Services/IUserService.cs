using Library.Api.Data.Models;
using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IUserService
{
    Task<UserDto> GetOrCreateAsync(string externalId, string email, string displayName, CancellationToken ct);
    Task<UserDto> GetMeAsync(Guid userId, CancellationToken ct);
    Task<PagedResultDto<UserDto>> ListAsync(UserQuery query, CancellationToken ct);
    Task<Result> UpdateRoleAsync(Guid userId, UserRole role, Guid actingUserId, CancellationToken ct);
}
