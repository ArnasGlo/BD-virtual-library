using Library.Api.Dtos;

namespace Library.Api.Services;

public interface ICategoryService
{
    Task<List<CategoryDto>> ListAsync(CancellationToken ct);

    // Staff only (the controller enforces the role).
    Task<List<AdminCategoryDto>> ListWithCountsAsync(CancellationToken ct);
    Task<Result<AdminCategoryDto>> CreateAsync(SaveCategoryRequest request, CancellationToken ct);
    Task<Result<AdminCategoryDto>> UpdateAsync(int id, SaveCategoryRequest request, CancellationToken ct);
    Task<Result> DeleteAsync(int id, CancellationToken ct);
}
