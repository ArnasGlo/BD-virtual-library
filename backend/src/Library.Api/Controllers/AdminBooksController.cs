using System.ComponentModel.DataAnnotations;
using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/admin/books")]
[Authorize(Policy = Policies.Librarian)]
public class AdminBooksController(IBookAdminService books, IGoogleBooksClient googleBooks) : ControllerBase
{
    // Fills the wishlist form now and the book form in milestone 10.
    [HttpGet("lookup")]
    public async Task<ActionResult<BookLookupDto>> LookupAsync(
        [Required, RegularExpression(IsbnFormat.Pattern)] string isbn, CancellationToken ct) =>
        this.ToActionResult(await googleBooks.LookupAsync(isbn, ct));

    [HttpGet("{bookId:int}/copies")]
    public async Task<ActionResult<BookCopiesDto>> GetCopiesAsync(int bookId, CancellationToken ct) =>
        this.ToActionResult(await books.GetCopiesAsync(bookId, ct));
}
