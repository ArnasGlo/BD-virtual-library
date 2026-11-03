using System.ComponentModel.DataAnnotations;
using Library.Api.Data.Models;

namespace Library.Api.Dtos;

public class UpdateUserRoleRequest
{
    // The JSON converter accepts combined names like "Librarian, Admin", which make an undefined value.
    [Required]
    [EnumDataType(typeof(UserRole))]
    public UserRole? Role { get; set; }
}
