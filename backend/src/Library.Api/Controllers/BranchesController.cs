using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/branches")]
public class BranchesController(IBranchService branches) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<BranchDto>>> ListAsync(CancellationToken ct) =>
        Ok(await branches.ListAsync(ct));
}
