using Library.Api.Dtos;

namespace Library.Api.Services;

// Staff only (the controller enforces the role).
public interface IBookAdminService
{
    Task<Result<BookCopiesDto>> GetCopiesAsync(int bookId, CancellationToken ct);
}
