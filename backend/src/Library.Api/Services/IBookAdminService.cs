using Library.Api.Dtos;

namespace Library.Api.Services;

// Staff only (the controller enforces the role).
public interface IBookAdminService
{
    Task<Result<AdminBookDto>> GetAsync(int id, CancellationToken ct);
    Task<Result<AdminBookDto>> CreateAsync(SaveBookRequest request, IFormFile? cover, CancellationToken ct);
    Task<Result<AdminBookDto>> UpdateAsync(int id, SaveBookRequest request, IFormFile? cover, CancellationToken ct);
    Task<Result> DeleteAsync(int id, CancellationToken ct);
    Task<Result<BookCopiesDto>> GetCopiesAsync(int bookId, CancellationToken ct);
}
