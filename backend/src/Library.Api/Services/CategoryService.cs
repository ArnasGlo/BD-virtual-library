using Library.Api.Data;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public class CategoryService(LibraryDbContext db) : ICategoryService
{
    public Task<List<CategoryDto>> ListAsync(CancellationToken ct) =>
        db.Categories.AsNoTracking()
            .OrderBy(c => EF.Functions.Collate(c.NameLt, Collations.Lithuanian))
            .Select(c => new CategoryDto(c.Id, c.NameLt, c.NameEn))
            .ToListAsync(ct);
}
