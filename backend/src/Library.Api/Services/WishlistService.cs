using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Library.Api.Services;

// Staff management of wishlist items. Voting on them is VotingService; Proposed → Won happens only there.
public class WishlistService(LibraryDbContext db, TimeProvider time, IGoogleBooksClient googleBooks) : IWishlistService
{
    public async Task<IReadOnlyList<WishlistItemDto>> GetAllAsync(CancellationToken ct) =>
        await ToDtos(
                db.WishlistItems
                    // The ballot first, then winners in the order staff handle them. Statuses are stored as text, so
                    // ordering by the column itself would be alphabetical.
                    .OrderBy(w => w.Status == WishlistStatus.Proposed ? 0 : w.Status == WishlistStatus.Won ? 1 : w.Status == WishlistStatus.Ordered ? 2 : 3)
                    .ThenByDescending(w => w.CreatedAt).ThenByDescending(w => w.Id),
                await OpenRoundIdAsync(ct))
            .ToListAsync(ct);

    public async Task<WishlistItemDto> CreateAsync(SaveWishlistItemRequest request, CancellationToken ct)
    {
        // Proposed, so it joins the open round straight away.
        var item = new WishlistItem { Title = "", Author = "", CreatedAt = time.GetUtcNow() };
        Apply(item, request);
        await DownloadCoverAsync(item, ct);
        db.WishlistItems.Add(item);
        await db.SaveChangesAsync(ct);
        return await GetOneAsync(item.Id, ct);
    }

    public async Task<Result<WishlistItemDto>> UpdateAsync(int id, SaveWishlistItemRequest request, CancellationToken ct)
    {
        var item = await db.WishlistItems.SingleOrDefaultAsync(w => w.Id == id, ct);
        if (item is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.WishlistItemNotFound);
        }

        var oldIsbn = item.Isbn;
        Apply(item, request);
        var isbnChanged = item.Isbn != oldIsbn;
        // A new ISBN means a new cover. Saving again also retries a download that failed the first time.
        if (isbnChanged || (item.Isbn is not null && item.CoverImage is null))
        {
            await DownloadCoverAsync(item, ct);
        }

        await db.SaveChangesAsync(ct);
        return await GetOneAsync(id, ct);
    }

    // Only a mistake can be deleted: a Proposed item nobody ever voted for. Anything with history stays.
    public async Task<Result> DeleteAsync(int id, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var item = await db.WishlistItems.SingleOrDefaultAsync(w => w.Id == id, ct);
        if (item is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.WishlistItemNotFound);
        }

        if (item.Status != WishlistStatus.Proposed || await db.Votes.AnyAsync(v => v.WishlistItemId == id, ct))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.WishlistItemInUse);
        }

        // Made from a reader's suggestion: the suggestion goes back to the review list instead of pointing nowhere.
        await db.BookSuggestions
            .Where(s => s.WishlistItemId == id)
            .ExecuteUpdateAsync(s => s.SetProperty(b => b.WishlistItemId, (int?)null).SetProperty(b => b.Status, SuggestionStatus.New), ct);
        db.WishlistItems.Remove(item);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.RestrictViolation })
        {
            // A vote landed after the check above; the item now has history after all.
            return new ServiceError(ErrorKind.Conflict, MessageKeys.WishlistItemInUse);
        }

        await transaction.CommitAsync(ct);
        return Result.Success;
    }

    // Won → Ordered → InLibrary, one step forward at a time, moved by staff. InLibrary links the catalog book,
    // so voters can be sent to it.
    public async Task<Result> ChangeStatusAsync(int id, WishlistStatus status, int? bookId, CancellationToken ct)
    {
        var item = await db.WishlistItems.SingleOrDefaultAsync(w => w.Id == id, ct);
        if (item is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.WishlistItemNotFound);
        }

        if ((item.Status, status) is not ((WishlistStatus.Won, WishlistStatus.Ordered) or (WishlistStatus.Ordered, WishlistStatus.InLibrary)))
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.WishlistStatusNotAllowed);
        }

        if (status == WishlistStatus.InLibrary)
        {
            if (!await db.Books.AnyAsync(b => b.Id == bookId, ct))
            {
                return new ServiceError(ErrorKind.NotFound, MessageKeys.BookNotFound);
            }

            item.BookId = bookId;
        }

        item.Status = status;
        await db.SaveChangesAsync(ct);
        return Result.Success;
    }

    public Task<CoverImageDto?> GetCoverAsync(int id, CancellationToken ct) =>
        db.WishlistItems.AsNoTracking()
            .Where(w => w.Id == id && w.CoverImage != null && w.CoverContentType != null)
            .Select(w => new CoverImageDto(w.CoverImage!, w.CoverContentType!))
            .SingleOrDefaultAsync(ct);

    private static void Apply(WishlistItem item, SaveWishlistItemRequest request)
    {
        item.Title = request.Title.Trim();
        item.Author = request.Author.Trim();
        item.Isbn = string.IsNullOrWhiteSpace(request.Isbn) ? null : request.Isbn;
        item.Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
    }

    private async Task DownloadCoverAsync(WishlistItem item, CancellationToken ct)
    {
        var cover = item.Isbn is null ? null : await googleBooks.DownloadCoverAsync(item.Isbn, ct);
        item.CoverImage = cover?.Content;
        item.CoverContentType = cover?.ContentType;
    }

    private async Task<WishlistItemDto> GetOneAsync(int id, CancellationToken ct) =>
        await ToDtos(db.WishlistItems.Where(w => w.Id == id), await OpenRoundIdAsync(ct)).SingleAsync(ct);

    private Task<int?> OpenRoundIdAsync(CancellationToken ct) =>
        db.VotingRounds.Where(r => r.ClosedAt == null).OrderBy(r => r.Month).Select(r => (int?)r.Id).FirstOrDefaultAsync(ct);

    // The cover bytes stay in the database; only whether there is one is read.
    private IQueryable<WishlistItemDto> ToDtos(IQueryable<WishlistItem> items, int? roundId) =>
        items.AsNoTracking()
            .Select(w => new
            {
                Item = w,
                HasCover = w.CoverContentType != null,
                Votes = db.Votes.Count(v => v.RoundId == roundId && v.WishlistItemId == w.Id),
                EverVoted = db.Votes.Any(v => v.WishlistItemId == w.Id),
                BookTitle = w.Book == null ? null : w.Book.Title,
            })
            .Select(x => new WishlistItemDto(
                x.Item.Id, x.Item.Title, x.Item.Author, x.Item.Isbn, x.Item.Note, x.Item.Status, x.Item.CreatedAt,
                WishlistCover.Url(x.Item.Id, x.Item.Isbn, x.HasCover), x.Votes,
                x.Item.Status == WishlistStatus.Proposed && !x.EverVoted, x.Item.BookId, x.BookTitle));
}
