using System.ComponentModel.DataAnnotations;

namespace Library.Api.Dtos;

public class CopyCodeRequest
{
    // As scanned or typed; the service normalises it. Longer than 16 to allow the dashes and spaces of a typed code.
    [Required]
    [StringLength(40)]
    public string? Code { get; set; }
}
