using Library.Api.Dtos;
using Library.Api.Services;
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
}
