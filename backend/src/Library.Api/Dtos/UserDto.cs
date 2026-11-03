using Library.Api.Data.Models;

namespace Library.Api.Dtos;

public record UserDto(Guid Id, string Email, string DisplayName, UserRole Role);
