using Library.Api.Dtos;

namespace Library.Api.Services;

public interface ICategoryService
{
    Task<List<CategoryDto>> ListAsync(CancellationToken ct);
}
