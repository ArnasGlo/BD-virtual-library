using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IBookService
{
    Task<PagedResultDto<BookListItemDto>> ListAsync(BookQuery query, CancellationToken ct);
}
