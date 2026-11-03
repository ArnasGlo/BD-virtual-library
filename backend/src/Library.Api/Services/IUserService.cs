using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IUserService
{
    Task<MeDto> GetOrCreateAsync(string externalId, string email, string displayName, CancellationToken ct);
    Task<MeDto> GetMeAsync(Guid userId, CancellationToken ct);
}
