using System.ComponentModel.DataAnnotations;

namespace Library.Api.Dtos;

public class PageQuery
{
    public const int MaxPageSize = 100;

    // Capped so the row offset ((Page - 1) * PageSize) can't overflow an int.
    [Range(1, int.MaxValue / MaxPageSize)]
    public int Page { get; set; } = 1;

    [Range(1, MaxPageSize)]
    public int PageSize { get; set; } = 20;
}
