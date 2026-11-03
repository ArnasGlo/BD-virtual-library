using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/me")]
public class MeController(IUserService users) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<UserDto>> GetAsync(CancellationToken ct) =>
        Ok(await users.GetMeAsync(User.GetUserId(), ct));
}
