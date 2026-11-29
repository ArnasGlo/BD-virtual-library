using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/books")]
public class BooksController(IBookService books) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResultDto<BookListItemDto>>> ListAsync([FromQuery] BookQuery query, CancellationToken ct) =>
        Ok(await books.ListAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<BookDetailsDto>> GetAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await books.GetAsync(id, ct));

    // Anonymous: an <img> tag cannot send the sign-in token, and a cover is public anyway. The link carries the
    // image hash (BookCover.Url), so a long cache is safe.
    [AllowAnonymous]
    [HttpGet("{id:int}/cover")]
    public async Task<ActionResult> GetCoverAsync(int id, CancellationToken ct)
    {
        var cover = await books.GetCoverAsync(id, ct);
        if (cover is null)
        {
            return NotFound();
        }

        Response.Headers.CacheControl = $"public, max-age={7 * 24 * 60 * 60}";
        return File(cover.Content, cover.ContentType);
    }
}
