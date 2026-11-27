using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/wishlist")]
public class WishlistController(IWishlistService wishlist) : ControllerBase
{
    private const int CoverCacheSeconds = 7 * 24 * 60 * 60;

    // Anonymous: an <img> tag can't send the sign-in token. A book cover is public information anyway.
    [AllowAnonymous]
    [HttpGet("{id:int}/cover")]
    public async Task<ActionResult> GetCoverAsync(int id, CancellationToken ct)
    {
        var cover = await wishlist.GetCoverAsync(id, ct);
        if (cover is null)
        {
            return NotFound();
        }

        // The link carries the ISBN (WishlistCover.Url), so a new cover gets a new link and a long cache is safe.
        Response.Headers.CacheControl = $"public, max-age={CoverCacheSeconds}";
        return File(cover.Content, cover.ContentType);
    }
}
