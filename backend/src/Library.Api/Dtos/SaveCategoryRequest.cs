using System.ComponentModel.DataAnnotations;

namespace Library.Api.Dtos;

// Both names until i18n (milestone 11) picks one by the chosen language.
public class SaveCategoryRequest
{
    [Required]
    [MaxLength(100)]
    public string NameLt { get; set; } = "";

    [Required]
    [MaxLength(100)]
    public string NameEn { get; set; } = "";
}
