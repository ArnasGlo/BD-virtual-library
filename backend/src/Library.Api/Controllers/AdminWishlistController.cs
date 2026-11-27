using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/admin/wishlist")]
[Authorize(Policy = Policies.Librarian)]
public class AdminWishlistController(IWishlistService wishlist) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<WishlistItemDto>>> GetAllAsync(CancellationToken ct) =>
        Ok(await wishlist.GetAllAsync(ct));

    [HttpPost]
    public async Task<ActionResult<WishlistItemDto>> CreateAsync(SaveWishlistItemRequest request, CancellationToken ct) =>
        Ok(await wishlist.CreateAsync(request, ct));

    [HttpPut("{id:int}")]
    public async Task<ActionResult<WishlistItemDto>> UpdateAsync(int id, SaveWishlistItemRequest request, CancellationToken ct) =>
        this.ToActionResult(await wishlist.UpdateAsync(id, request, ct));

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> DeleteAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await wishlist.DeleteAsync(id, ct));

    [HttpPost("{id:int}/status")]
    public async Task<ActionResult> ChangeStatusAsync(int id, ChangeWishlistStatusRequest request, CancellationToken ct) =>
        this.ToActionResult(await wishlist.ChangeStatusAsync(id, request.Status!.Value, request.BookId, ct));
}
