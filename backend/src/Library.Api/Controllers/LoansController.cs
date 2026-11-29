using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/loans")]
public class LoansController(ILoanService loans) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<LoanDto>> BorrowAsync(CopyCodeRequest request, CancellationToken ct) =>
        this.ToActionResult(await loans.BorrowAsync(User.GetUserId(), request.Code!, ct));

    [HttpPost("return")]
    public async Task<ActionResult<LoanDto>> ReturnAsync(CopyCodeRequest request, CancellationToken ct) =>
        this.ToActionResult(await loans.ReturnAsync(User.GetUserId(), request.Code!, ct));

    [HttpPost("{id:int}/extend")]
    public async Task<ActionResult<MyLoanDto>> ExtendAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await loans.ExtendAsync(User.GetUserId(), id, ct));

    [Authorize(Policy = Policies.Librarian)]
    [HttpPost("confirm")]
    public async Task<ActionResult> ConfirmAsync(CopyCodeRequest request, CancellationToken ct) =>
        this.ToActionResult(await loans.ConfirmReturnAsync(User.GetUserId(), request.Code!, ct));

    [Authorize(Policy = Policies.Librarian)]
    [HttpGet("pending")]
    public async Task<ActionResult<List<PendingReturnDto>>> GetPendingAsync(CancellationToken ct) =>
        Ok(await loans.GetPendingAsync(ct));

    [Authorize(Policy = Policies.Librarian)]
    [HttpGet("overdue")]
    public async Task<ActionResult<List<OverdueLoanDto>>> GetOverdueAsync(CancellationToken ct) =>
        Ok(await loans.GetOverdueAsync(ct));

    [Authorize(Policy = Policies.Librarian)]
    [HttpPost("{id:int}/lost")]
    public async Task<ActionResult> MarkLostAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await loans.MarkLostAsync(id, ct));
}
