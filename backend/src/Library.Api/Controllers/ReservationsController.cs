using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/reservations")]
public class ReservationsController(IReservationService reservations) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<ReservationDto>> CreateAsync(CreateReservationRequest request, CancellationToken ct) =>
        this.ToActionResult(await reservations.ReserveAsync(User.GetUserId(), request.BookId!.Value, request.BranchId!.Value, ct));

    [HttpGet("mine")]
    public async Task<ActionResult<MyReservationsDto>> GetMineAsync(CancellationToken ct) =>
        Ok(await reservations.GetMineAsync(User.GetUserId(), ct));
}
