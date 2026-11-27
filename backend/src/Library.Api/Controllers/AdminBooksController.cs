using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/admin/books")]
[Authorize(Policy = Policies.Librarian)]
public class AdminBooksController(IBookAdminService books) : ControllerBase
{
    [HttpGet("{bookId:int}/copies")]
    public async Task<ActionResult<BookCopiesDto>> GetCopiesAsync(int bookId, CancellationToken ct) =>
        this.ToActionResult(await books.GetCopiesAsync(bookId, ct));
}
