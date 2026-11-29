using Library.Api.Data.Models;
using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IWishlistService
{
    Task<IReadOnlyList<WishlistItemDto>> GetAllAsync(CancellationToken ct);
    Task<WishlistItemDto> CreateAsync(SaveWishlistItemRequest request, CancellationToken ct);
    Task<Result<WishlistItemDto>> UpdateAsync(int id, SaveWishlistItemRequest request, CancellationToken ct);
    Task<Result> DeleteAsync(int id, CancellationToken ct);
    Task<Result> ChangeStatusAsync(int id, WishlistStatus status, int? bookId, CancellationToken ct);
    Task<CoverImageDto?> GetCoverAsync(int id, CancellationToken ct);
}
