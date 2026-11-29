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
public class AdminBooksController(IBookAdminService books, ICopyAdminService copies, IGoogleBooksClient googleBooks) : ControllerBase
{
    // The 2 MB cover plus the other fields.
    private const int MaxRequestBytes = GoogleBooksClient.MaxCoverBytes + 64 * 1024;

    // Fills the wishlist form and the book form.
    [HttpGet("lookup")]
    public async Task<ActionResult<BookLookupDto>> LookupAsync(
        [Required, RegularExpression(IsbnFormat.Pattern)] string isbn, CancellationToken ct) =>
        this.ToActionResult(await googleBooks.LookupAsync(isbn, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<AdminBookDto>> GetAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await books.GetAsync(id, ct));

    // A form, not JSON, because the cover file comes with it. The size cap stops a huge upload before it is read.
    [HttpPost]
    [RequestSizeLimit(MaxRequestBytes)]
    public async Task<ActionResult<AdminBookDto>> CreateAsync([FromForm] SaveBookRequest request, IFormFile? cover, CancellationToken ct) =>
        this.ToActionResult(await books.CreateAsync(request, cover, ct));

    [HttpPut("{id:int}")]
    [RequestSizeLimit(MaxRequestBytes)]
    public async Task<ActionResult<AdminBookDto>> UpdateAsync(int id, [FromForm] SaveBookRequest request, IFormFile? cover, CancellationToken ct) =>
        this.ToActionResult(await books.UpdateAsync(id, request, cover, ct));

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> DeleteAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await books.DeleteAsync(id, ct));

    [HttpGet("{bookId:int}/copies")]
    public async Task<ActionResult<BookCopiesDto>> GetCopiesAsync(int bookId, CancellationToken ct) =>
        this.ToActionResult(await books.GetCopiesAsync(bookId, ct));

    [HttpPost("{bookId:int}/copies")]
    public async Task<ActionResult<List<StaffCopyDto>>> AddCopiesAsync(int bookId, AddCopiesRequest request, CancellationToken ct) =>
        this.ToActionResult(await copies.AddAsync(bookId, request.BranchId!.Value, request.Count!.Value, ct));
}
