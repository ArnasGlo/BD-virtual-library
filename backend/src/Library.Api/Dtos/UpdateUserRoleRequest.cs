using System.ComponentModel.DataAnnotations;
using Library.Api.Data.Models;

namespace Library.Api.Dtos;

public class UpdateUserRoleRequest
{
    [Required]
    public UserRole? Role { get; set; }
}
