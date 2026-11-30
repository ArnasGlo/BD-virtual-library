using Library.Api.Auth;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/dashboard")]
public class DashboardController(IDashboardService dashboard) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<DashboardDto>> GetAsync(CancellationToken ct)
    {
        var isStaff = User.IsInRole(nameof(UserRole.Librarian)) || User.IsInRole(nameof(UserRole.Admin));
        return Ok(await dashboard.GetAsync(User.GetUserId(), isStaff, ct));
    }
}
