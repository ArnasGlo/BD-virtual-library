using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/copies")]
public class CopiesController(ILoanService loans) : ControllerBase
{
    // The scan page's first call: which book this is and whether you can borrow or return it.
    [HttpGet("{code}")]
    public async Task<ActionResult<CopyScanDto>> ScanAsync(string code, CancellationToken ct) =>
        this.ToActionResult(await loans.ScanAsync(User.GetUserId(), code, ct));
}
