using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Library.Api.Services;

public class BookAdminService(LibraryDbContext db, IGoogleBooksClient googleBooks) : IBookAdminService
{
    public async Task<Result<AdminBookDto>> GetAsync(int id, CancellationToken ct)
    {
        var book = await db.Books.AsNoTracking()
            .Where(b => b.Id == id)
            .Select(b => new AdminBookDto(
                b.Id, b.Title, b.Author, b.Isbn, b.Year, b.Language, b.CategoryId, b.Description, b.CoverUrl,
                b.CoverContentType != null,
                !b.Copies.Any() && !db.WishlistItems.Any(w => w.BookId == b.Id)))
            .SingleOrDefaultAsync(ct);
        return book is null ? new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound) : book;
    }

    public async Task<Result<AdminBookDto>> CreateAsync(SaveBookRequest request, IFormFile? cover, CancellationToken ct)
    {
        var book = new Book { Title = "", Author = "", CoverUrl = "" };
        db.Books.Add(book);
        return await SaveAsync(book, request, cover, ct);
    }

    public async Task<Result<AdminBookDto>> UpdateAsync(int id, SaveBookRequest request, IFormFile? cover, CancellationToken ct)
    {
        var book = await db.Books.SingleOrDefaultAsync(b => b.Id == id, ct);
        if (book is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound);
        }

        return await SaveAsync(book, request, cover, ct);
    }

    // Only a mistake can be deleted: a book with any copy (Lost too) or a wishlist item pointing to it has history.
    public async Task<Result> DeleteAsync(int id, CancellationToken ct)
    {
        var book = await db.Books.SingleOrDefaultAsync(b => b.Id == id, ct);
        if (book is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound);
        }

        if (await db.Copies.AnyAsync(c => c.BookId == id, ct) || await db.WishlistItems.AnyAsync(w => w.BookId == id, ct))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.BookInUse);
        }

        db.Books.Remove(book);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.RestrictViolation })
        {
            // A copy or wishlist link was added after the check above.
            return new ServiceError(ErrorKind.Conflict, MessageKeys.BookInUse);
        }

        return Result.Success;
    }

    // Every copy, Lost ones too (they can be marked found). The label page leaves Lost ones out.
    public async Task<Result<BookCopiesDto>> GetCopiesAsync(int bookId, CancellationToken ct)
    {
        var title = await db.Books.Where(b => b.Id == bookId).Select(b => b.Title).SingleOrDefaultAsync(ct);
        if (title is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound);
        }

        var copies = await db.Copies.AsNoTracking()
            .Where(c => c.BookId == bookId)
            .OrderBy(c => EF.Functions.Collate(c.Branch.NameLt, Collations.Lithuanian)).ThenBy(c => c.Code)
            .Select(c => new StaffCopyDto(c.Id, c.Code, c.BranchId, c.Branch.NameLt, c.Branch.NameEn, c.State,
                !db.Loans.Any(l => l.CopyId == c.Id) && !db.Reservations.Any(r => r.CopyId == c.Id)))
            .ToListAsync(ct);

        return new BookCopiesDto(bookId, title, copies);
    }

    private async Task<Result<AdminBookDto>> SaveAsync(Book book, SaveBookRequest request, IFormFile? cover, CancellationToken ct)
    {
        if (!await db.Categories.AnyAsync(c => c.Id == request.CategoryId, ct))
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.CategoryNotFound);
        }

        book.Title = request.Title.Trim();
        book.Author = request.Author.Trim();
        book.Isbn = string.IsNullOrWhiteSpace(request.Isbn) ? null : request.Isbn;
        book.Year = request.Year;
        book.Language = request.Language!.Value;
        book.CategoryId = request.CategoryId!.Value;
        book.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();

        var coverError = await ApplyCoverAsync(book, request, cover, ct);
        if (coverError is not null)
        {
            return coverError;
        }

        // A stored image's link needs the book's id, which a new book gets only when saved: both saves in one
        // transaction, so nobody sees a book without its cover.
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        try
        {
            await db.SaveChangesAsync(ct);
            if (book.CoverImage is not null && book.CoverUrl == "")
            {
                book.CoverUrl = BookCover.Url(book.Id, book.CoverImage);
                await db.SaveChangesAsync(ct);
            }
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.IsbnTaken);
        }

        await transaction.CommitAsync(ct);
        return await GetAsync(book.Id, ct);
    }

    // A new stored image leaves CoverUrl empty for SaveAsync to fill once the book has an id.
    private async Task<ServiceError?> ApplyCoverAsync(Book book, SaveBookRequest request, IFormFile? cover, CancellationToken ct)
    {
        CoverImageDto? image;
        if (cover is not null)
        {
            image = await ReadUploadAsync(cover, ct);
            if (image is null)
            {
                return new ServiceError(ErrorKind.Invalid, MessageKeys.CoverInvalid);
            }
        }
        else if (request.CoverFromIsbn)
        {
            image = book.Isbn is null ? null : await googleBooks.DownloadCoverAsync(book.Isbn, ct);
            if (image is null)
            {
                return new ServiceError(ErrorKind.Conflict, MessageKeys.CoverNotFound);
            }
        }
        // The form may send back the link it was given; that keeps the current cover instead of replacing it.
        else if (!string.IsNullOrWhiteSpace(request.CoverUrl) && request.CoverUrl != book.CoverUrl)
        {
            if (!Uri.TryCreate(request.CoverUrl, UriKind.Absolute, out var url) || url.Scheme != Uri.UriSchemeHttps)
            {
                return new ServiceError(ErrorKind.Invalid, MessageKeys.CoverInvalid);
            }

            book.CoverUrl = url.ToString();
            book.CoverImage = null;
            book.CoverContentType = null;
            return null;
        }
        else
        {
            // Nothing new: an edit keeps its cover, a new book has none.
            return book.CoverUrl == "" ? new ServiceError(ErrorKind.Invalid, MessageKeys.CoverRequired) : null;
        }

        book.CoverImage = image.Content;
        book.CoverContentType = image.ContentType;
        book.CoverUrl = "";
        return null;
    }

    // Same rules as a Google cover: at most 2 MB, and JPEG, PNG or WebP by the file's first bytes, not its name.
    private static async Task<CoverImageDto?> ReadUploadAsync(IFormFile cover, CancellationToken ct)
    {
        if (cover.Length is 0 or > GoogleBooksClient.MaxCoverBytes)
        {
            return null;
        }

        using var buffer = new MemoryStream();
        await cover.CopyToAsync(buffer, ct);
        var content = buffer.ToArray();
        var contentType = GoogleBooksClient.ImageType(content);
        return contentType is null ? null : new CoverImageDto(content, contentType);
    }
}
