using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/users")]
[Authorize(Policy = Policies.Admin)]
public class UsersController(IUserService users) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResultDto<UserDto>>> ListAsync([FromQuery] UserQuery query, CancellationToken ct) =>
        Ok(await users.ListAsync(query, ct));

    [HttpPut("{id:guid}/role")]
    public async Task<ActionResult> UpdateRoleAsync(Guid id, UpdateUserRoleRequest request, CancellationToken ct) =>
        this.ToActionResult(await users.UpdateRoleAsync(id, request.Role!.Value, User.GetUserId(), ct));
}
