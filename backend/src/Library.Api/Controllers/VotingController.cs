using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/voting")]
public class VotingController(IVotingService voting) : ControllerBase
{
    [HttpGet("current")]
    public async Task<ActionResult<VotingRoundDto>> GetCurrentAsync(CancellationToken ct) =>
        Ok(await voting.GetCurrentAsync(User.GetUserId(), ct));

    // PUT: a person has one vote per round, and voting again replaces it.
    [HttpPut("current/vote")]
    public async Task<ActionResult> VoteAsync(VoteRequest request, CancellationToken ct) =>
        this.ToActionResult(await voting.VoteAsync(User.GetUserId(), request.WishlistItemId!.Value, ct));

    [HttpDelete("current/vote")]
    public async Task<ActionResult> WithdrawVoteAsync(CancellationToken ct) =>
        this.ToActionResult(await voting.WithdrawVoteAsync(User.GetUserId(), ct));

    [HttpGet("winners")]
    public async Task<ActionResult<IReadOnlyList<VotingWinnerDto>>> GetWinnersAsync(CancellationToken ct) =>
        Ok(await voting.GetWinnersAsync(ct));
}
