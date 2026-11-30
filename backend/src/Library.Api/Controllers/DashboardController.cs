using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/dashboard")]
public class DashboardController(IDashboardService dashboard, IAuthorizationService authorization) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<DashboardDto>> GetAsync(CancellationToken ct)
    {
        // The same policy that guards the staff pages decides who sees the library row.
        var isStaff = (await authorization.AuthorizeAsync(User, Policies.Librarian)).Succeeded;
        return Ok(await dashboard.GetAsync(User.GetUserId(), isStaff, ct));
    }
}
