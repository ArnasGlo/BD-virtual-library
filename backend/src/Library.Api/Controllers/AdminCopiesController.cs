using Library.Api.Auth;
using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/admin/copies")]
[Authorize(Policy = Policies.Librarian)]
public class AdminCopiesController(ICopyAdminService copies) : ControllerBase
{
    [HttpDelete("{id:int}")]
    public async Task<ActionResult> DeleteAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await copies.DeleteAsync(id, ct));

    [HttpPost("{id:int}/found")]
    public async Task<ActionResult> MarkFoundAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await copies.MarkFoundAsync(id, ct));
}
