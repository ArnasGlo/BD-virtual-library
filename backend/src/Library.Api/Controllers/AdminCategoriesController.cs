using Library.Api.Auth;
using Library.Api.Dtos;
using Library.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

[ApiController]
[Route("api/admin/categories")]
[Authorize(Policy = Policies.Librarian)]
public class AdminCategoriesController(ICategoryService categories) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<AdminCategoryDto>>> ListAsync(CancellationToken ct) =>
        Ok(await categories.ListWithCountsAsync(ct));

    [HttpPost]
    public async Task<ActionResult<AdminCategoryDto>> CreateAsync(SaveCategoryRequest request, CancellationToken ct) =>
        this.ToActionResult(await categories.CreateAsync(request, ct));

    [HttpPut("{id:int}")]
    public async Task<ActionResult<AdminCategoryDto>> UpdateAsync(int id, SaveCategoryRequest request, CancellationToken ct) =>
        this.ToActionResult(await categories.UpdateAsync(id, request, ct));

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> DeleteAsync(int id, CancellationToken ct) =>
        this.ToActionResult(await categories.DeleteAsync(id, ct));
}
