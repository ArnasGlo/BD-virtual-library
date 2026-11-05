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

        if (branchId is not null)
        {
            books = books.Where(b => b.Copies.Any(c => c.BranchId == branchId));
        }

        if (query.AvailableOnly)
        {
            books = books.Where(b => b.Copies.Any(c => c.State == CopyState.Available && (branchId == null || c.BranchId == branchId)));
        }

        var sorted = query.Sort switch
        {
            BookSort.Author => books.OrderBy(b => b.Author).ThenBy(b => b.Title),
            // Postgres puts NULLs first in descending order; books without a year go last instead.
            BookSort.Newest => books.OrderBy(b => b.Year == null).ThenByDescending(b => b.Year).ThenBy(b => b.Title),
            _ => books.OrderBy(b => b.Title),
        };

        return sorted.ThenBy(b => b.Id)
            .Select(b => new BookListItemDto(
                b.Id, b.Title, b.Author, b.CoverUrl, b.Language, b.CategoryId,
                b.Copies.Count(c => c.State == CopyState.Available && (branchId == null || c.BranchId == branchId))))
            .ToPageAsync(query, ct);
    }
}
