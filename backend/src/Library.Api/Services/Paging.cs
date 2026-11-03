using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public static class Paging
{
    // The query must already be ordered, or pages can overlap.
    public static async Task<PagedResultDto<T>> ToPageAsync<T>(this IQueryable<T> query, PageQuery page, CancellationToken ct)
    {
        var totalCount = await query.CountAsync(ct);
        var items = await query.Skip((page.Page - 1) * page.PageSize).Take(page.PageSize).ToListAsync(ct);
        return new PagedResultDto<T>(items, page.Page, page.PageSize, totalCount);
    }
}
