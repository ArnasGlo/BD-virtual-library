using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IBookService
{
    Task<PagedResultDto<BookListItemDto>> ListAsync(BookQuery query, CancellationToken ct);
    Task<Result<BookDetailsDto>> GetAsync(int id, CancellationToken ct);
}
