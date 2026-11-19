using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/queue")]
public class QueueController(IReservationService reservations) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<QueueEntryDto>> JoinAsync(JoinQueueRequest request, CancellationToken ct) =>
        this.ToActionResult(await reservations.JoinQueueAsync(User.GetUserId(), request.BookId!.Value, request.BranchId!.Value, ct));

    // DELETE, unlike cancelling a reservation: a queue entry keeps no history.
    [HttpDelete("{id:int}")]
    public async Task<ActionResult> LeaveAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await reservations.LeaveQueueAsync(User.GetUserId(), id, ct));
}
