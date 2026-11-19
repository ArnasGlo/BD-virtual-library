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

    // POST, not DELETE: the reservation stays as history with status Cancelled.
    [HttpPost("{id:int}/cancel")]
    public async Task<ActionResult> CancelAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await reservations.CancelAsync(User.GetUserId(), id, ct));

    [HttpGet("mine")]
    public async Task<ActionResult<MyReservationsDto>> GetMineAsync(CancellationToken ct) =>
        Ok(await reservations.GetMineAsync(User.GetUserId(), ct));
}
