using System.ComponentModel.DataAnnotations;
using Library.Api.Data.Models;

namespace Library.Api.Dtos;

public class BookQuery : PageQuery
{
    // Part of the title or author; case and Lithuanian letters are ignored.
    [MaxLength(200)]
    public string? Search { get; set; }

    public int? CategoryId { get; set; }

    // Query binding accepts numbers too, so undefined values are rejected here.
    [EnumDataType(typeof(BookLanguage))]
    public BookLanguage? Language { get; set; }

    // Limits the list to books held at this branch and counts free copies there only.
    public int? BranchId { get; set; }

    public bool AvailableOnly { get; set; }

    [EnumDataType(typeof(BookSort))]
    public BookSort Sort { get; set; } = BookSort.Title;
}
