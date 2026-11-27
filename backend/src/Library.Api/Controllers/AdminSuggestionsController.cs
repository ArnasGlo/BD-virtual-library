using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/admin/suggestions")]
[Authorize(Policy = Policies.Librarian)]
public class AdminSuggestionsController(ISuggestionService suggestions) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SuggestionDto>>> GetAllAsync(CancellationToken ct) =>
        Ok(await suggestions.GetAllAsync(ct));

    [HttpPost("{id:int}/wishlist")]
    public async Task<ActionResult<WishlistItemDto>> AddToWishlistAsync(int id, SaveWishlistItemRequest item, CancellationToken ct) =>
        this.ToActionResult(await suggestions.AddToWishlistAsync(id, item, ct));

    // POST, not DELETE: a dismissed suggestion stays, so the reader still sees its status.
    [HttpPost("{id:int}/dismiss")]
    public async Task<ActionResult> DismissAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await suggestions.DismissAsync(id, ct));
}
