using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/suggestions")]
public class SuggestionsController(ISuggestionService suggestions) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<SuggestionDto>> CreateAsync(CreateSuggestionRequest request, CancellationToken ct) =>
        Ok(await suggestions.CreateAsync(User.GetUserId(), request, ct));

    [HttpGet("mine")]
    public async Task<ActionResult<IReadOnlyList<SuggestionDto>>> GetMineAsync(CancellationToken ct) =>
        Ok(await suggestions.GetMineAsync(User.GetUserId(), ct));
}
