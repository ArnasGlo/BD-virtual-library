using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Library.Api.Services;

public class CategoryService(LibraryDbContext db) : ICategoryService
{
    public Task<List<CategoryDto>> ListAsync(CancellationToken ct) =>
        db.Categories.AsNoTracking()
            .OrderBy(c => EF.Functions.Collate(c.NameLt, Collations.Lithuanian))
            .Select(c => new CategoryDto(c.Id, c.NameLt, c.NameEn))
            .ToListAsync(ct);

    public Task<List<AdminCategoryDto>> ListWithCountsAsync(CancellationToken ct) =>
        ToDtos(db.Categories.OrderBy(c => EF.Functions.Collate(c.NameLt, Collations.Lithuanian))).ToListAsync(ct);

    public async Task<Result<AdminCategoryDto>> CreateAsync(SaveCategoryRequest request, CancellationToken ct)
    {
        var category = new Category { NameLt = "", NameEn = "" };
        db.Categories.Add(category);
        return await SaveAsync(category, request, ct);
    }

    public async Task<Result<AdminCategoryDto>> UpdateAsync(int id, SaveCategoryRequest request, CancellationToken ct)
    {
        var category = await db.Categories.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (category is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.CategoryNotFound);
        }

        return await SaveAsync(category, request, ct);
    }

    // Every book has a category, so only an unused one can go.
    public async Task<Result> DeleteAsync(int id, CancellationToken ct)
    {
        var category = await db.Categories.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (category is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.CategoryNotFound);
        }

        if (await db.Books.AnyAsync(b => b.CategoryId == id, ct))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.CategoryInUse);
        }

        db.Categories.Remove(category);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.RestrictViolation })
        {
            // A book got this category after the check above.
            return new ServiceError(ErrorKind.Conflict, MessageKeys.CategoryInUse);
        }

        return Result.Success;
    }

    private async Task<Result<AdminCategoryDto>> SaveAsync(Category category, SaveCategoryRequest request, CancellationToken ct)
    {
        var nameLt = request.NameLt.Trim();
        var nameEn = request.NameEn.Trim();
        // "Romanai" and "romanai" would look like two filters for the same thing. The unique indexes are case
        // sensitive, so this check catches the rest; they still stop two exact duplicates saved at once.
        if (await db.Categories.AnyAsync(c => c.Id != category.Id
                && (c.NameLt.ToLower() == nameLt.ToLower() || c.NameEn.ToLower() == nameEn.ToLower()), ct))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.CategoryNameTaken);
        }

        category.NameLt = nameLt;
        category.NameEn = nameEn;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.CategoryNameTaken);
        }

        return await ToDtos(db.Categories.Where(c => c.Id == category.Id)).SingleAsync(ct);
    }

    private IQueryable<AdminCategoryDto> ToDtos(IQueryable<Category> categories) =>
        categories.AsNoTracking()
            .Select(c => new AdminCategoryDto(c.Id, c.NameLt, c.NameEn, db.Books.Count(b => b.CategoryId == c.Id)));
}
