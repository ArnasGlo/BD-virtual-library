using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/me")]
public class MeController(IUserService users, ILoanService loans) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<UserDto>> GetAsync(CancellationToken ct) =>
        Ok(await users.GetMeAsync(User.GetUserId(), ct));

    [HttpGet("loans")]
    public async Task<ActionResult<List<MyLoanDto>>> GetLoansAsync(CancellationToken ct) =>
        Ok(await loans.GetMineAsync(User.GetUserId(), ct));
}
