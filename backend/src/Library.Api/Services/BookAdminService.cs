using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public class BookAdminService(LibraryDbContext db) : IBookAdminService
{
    // Copies that need a label: a Lost one isn't on any shelf, a borrowed one comes back and keeps its label.
    public async Task<Result<BookCopiesDto>> GetCopiesAsync(int bookId, CancellationToken ct)
    {
        var title = await db.Books.Where(b => b.Id == bookId).Select(b => b.Title).SingleOrDefaultAsync(ct);
        if (title is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound);
        }

        var copies = await db.Copies.AsNoTracking()
            .Where(c => c.BookId == bookId && c.State != CopyState.Lost)
            .OrderBy(c => EF.Functions.Collate(c.Branch.NameLt, Collations.Lithuanian)).ThenBy(c => c.Code)
            .Select(c => new StaffCopyDto(c.Id, c.Code, c.BranchId, c.Branch.NameLt, c.State))
            .ToListAsync(ct);

        return new BookCopiesDto(bookId, title, copies);
    }
}
