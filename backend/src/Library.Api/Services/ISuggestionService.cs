using Library.Api.Dtos;

namespace Library.Api.Services;

public interface ISuggestionService
{
    Task<SuggestionDto> CreateAsync(Guid userId, CreateSuggestionRequest request, CancellationToken ct);
    Task<IReadOnlyList<SuggestionDto>> GetMineAsync(Guid userId, CancellationToken ct);
    Task<IReadOnlyList<SuggestionDto>> GetAllAsync(CancellationToken ct);
    Task<Result<WishlistItemDto>> AddToWishlistAsync(int id, SaveWishlistItemRequest item, CancellationToken ct);
    Task<Result> DismissAsync(int id, CancellationToken ct);
}
