using System.Linq.Expressions;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

// Readers' book ideas. Staff turn one into a wishlist item or dismiss it; either way it is reviewed only once.
public class SuggestionService(LibraryDbContext db, TimeProvider time, IWishlistService wishlist) : ISuggestionService
{
    private static readonly Expression<Func<BookSuggestion, SuggestionDto>> _toDto = s => new SuggestionDto(
        s.Id, s.Title, s.Author, s.LinkOrIsbn, s.Note, s.Status, s.CreatedAt, s.User.DisplayName);

    public async Task<SuggestionDto> CreateAsync(Guid userId, CreateSuggestionRequest request, CancellationToken ct)
    {
        var suggestion = new BookSuggestion
        {
            Title = request.Title.Trim(),
            Author = Clean(request.Author),
            LinkOrIsbn = Clean(request.LinkOrIsbn),
            Note = Clean(request.Note),
            UserId = userId,
            CreatedAt = time.GetUtcNow(),
        };
        db.BookSuggestions.Add(suggestion);
        await db.SaveChangesAsync(ct);
        return await db.BookSuggestions.AsNoTracking().Where(s => s.Id == suggestion.Id).Select(_toDto).SingleAsync(ct);
    }

    public async Task<IReadOnlyList<SuggestionDto>> GetMineAsync(Guid userId, CancellationToken ct) =>
        await db.BookSuggestions.AsNoTracking()
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.CreatedAt).ThenByDescending(s => s.Id)
            .Select(_toDto)
            .ToListAsync(ct);

    // New ones first: they are the ones waiting for staff.
    public async Task<IReadOnlyList<SuggestionDto>> GetAllAsync(CancellationToken ct) =>
        await db.BookSuggestions.AsNoTracking()
            .OrderBy(s => s.Status != SuggestionStatus.New).ThenByDescending(s => s.CreatedAt).ThenByDescending(s => s.Id)
            .Select(_toDto)
            .ToListAsync(ct);

    // The item comes from staff's form (pre-filled from the suggestion, then corrected: an item needs an author,
    // and its ISBN brings the cover). Creating the item and closing the suggestion commit together.
    public async Task<Result<WishlistItemDto>> AddToWishlistAsync(int id, SaveWishlistItemRequest item, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var error = await ClaimAsync(id, SuggestionStatus.AddedToWishlist, ct);
        if (error is not null)
        {
            return error;
        }

        var created = await wishlist.CreateAsync(item, ct);
        await db.BookSuggestions.Where(s => s.Id == id).ExecuteUpdateAsync(s => s.SetProperty(b => b.WishlistItemId, created.Id), ct);
        await transaction.CommitAsync(ct);
        return created;
    }

    public async Task<Result> DismissAsync(int id, CancellationToken ct)
    {
        var error = await ClaimAsync(id, SuggestionStatus.Dismissed, ct);
        return error is null ? Result.Success : error;
    }

    // Moves a New suggestion to its reviewed status in one statement, so two staff members clicking at once
    // can't both review it (the second one's update finds it no longer New).
    private async Task<ServiceError?> ClaimAsync(int id, SuggestionStatus status, CancellationToken ct)
    {
        var claimed = await db.BookSuggestions
            .Where(s => s.Id == id && s.Status == SuggestionStatus.New)
            .ExecuteUpdateAsync(s => s.SetProperty(b => b.Status, status), ct);
        if (claimed == 1)
        {
            return null;
        }

        return await db.BookSuggestions.AnyAsync(s => s.Id == id, ct)
            ? new ServiceError(ErrorKind.Conflict, MessageKeys.SuggestionAlreadyReviewed)
            : new ServiceError(ErrorKind.NotFound, MessageKeys.SuggestionNotFound);
    }

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
