using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public class BookService(LibraryDbContext db) : IBookService
{
    public Task<PagedResultDto<BookListItemDto>> ListAsync(BookQuery query, CancellationToken ct)
    {
        var books = db.Books.AsNoTracking();
        var branchId = query.BranchId;

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var pattern = SearchPattern.Contains(query.Search.Trim());
            books = books.Where(b =>
                EF.Functions.ILike(EF.Functions.Unaccent(b.Title), EF.Functions.Unaccent(pattern))
                || EF.Functions.ILike(EF.Functions.Unaccent(b.Author), EF.Functions.Unaccent(pattern)));
        }

        if (query.CategoryId is not null)
        {
            books = books.Where(b => b.CategoryId == query.CategoryId);
        }

        if (query.Language is not null)
        {
            books = books.Where(b => b.Language == query.Language);
        }

        // AvailableOnly already implies the branch holds a copy, so one subquery is enough.
        if (query.AvailableOnly)
        {
            books = books.Where(b => b.Copies.Any(c => c.State == CopyState.Available && (branchId == null || c.BranchId == branchId)));
        }
        else if (branchId is not null)
        {
            // A Lost copy is out of circulation, so it doesn't make the branch hold the book.
            books = books.Where(b => b.Copies.Any(c => c.BranchId == branchId && c.State != CopyState.Lost));
        }

        var sorted = query.Sort switch
        {
            BookSort.Author => books
                .OrderBy(b => EF.Functions.Collate(b.Author, Collations.Lithuanian))
                .ThenBy(b => EF.Functions.Collate(b.Title, Collations.Lithuanian)),
            // Postgres puts NULLs first in descending order; books without a year go last instead.
            BookSort.Newest => books
                .OrderBy(b => b.Year == null).ThenByDescending(b => b.Year)
                .ThenBy(b => EF.Functions.Collate(b.Title, Collations.Lithuanian)),
            _ => books.OrderBy(b => EF.Functions.Collate(b.Title, Collations.Lithuanian)),
        };

        return sorted.ThenBy(b => b.Id)
            .Select(b => new BookListItemDto(
                b.Id, b.Title, b.Author, b.CoverUrl, b.Language, b.CategoryId,
                b.Copies.Count(c => c.State == CopyState.Available && (branchId == null || c.BranchId == branchId))))
            .ToPageAsync(query, ct);
    }

    public async Task<Result<BookDetailsDto>> GetAsync(int id, CancellationToken ct)
    {
        var book = await db.Books.AsNoTracking()
            .Where(b => b.Id == id)
            .Select(b => new BookDetailsDto(
                b.Id, b.Title, b.Author, b.Isbn, b.Year, b.Language, b.Description, b.CoverUrl,
                new CategoryDto(b.Category.Id, b.Category.NameLt, b.Category.NameEn),
                new List<BranchCopiesDto>()))
            .SingleOrDefaultAsync(ct);
        if (book is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound);
        }

        var branches = await db.Copies.AsNoTracking()
            .Where(c => c.BookId == id && c.State != CopyState.Lost)
            .GroupBy(c => new { c.Branch.Id, c.Branch.NameLt, c.Branch.NameEn, c.Branch.Address })
            .OrderBy(g => EF.Functions.Collate(g.Key.NameLt, Collations.Lithuanian))
            .Select(g => new BranchCopiesDto(
                g.Key.Id, g.Key.NameLt, g.Key.NameEn, g.Key.Address,
                g.Count(c => c.State == CopyState.Available), g.Count()))
            .ToListAsync(ct);

        return book with { Branches = branches };
    }

    public Task<CoverImageDto?> GetCoverAsync(int id, CancellationToken ct) =>
        db.Books.AsNoTracking()
            .Where(b => b.Id == id && b.CoverImage != null && b.CoverContentType != null)
            .Select(b => new CoverImageDto(b.CoverImage!, b.CoverContentType!))
            .SingleOrDefaultAsync(ct);
}
