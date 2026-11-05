using Library.Api.Data;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public class CategoryService(LibraryDbContext db) : ICategoryService
{
    public Task<List<CategoryDto>> ListAsync(CancellationToken ct) =>
        db.Categories.AsNoTracking()
            .OrderBy(c => c.NameLt)
            .Select(c => new CategoryDto(c.Id, c.NameLt, c.NameEn))
            .ToListAsync(ct);
}
