using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IReservationService
{
    Task<Result<ReservationDto>> ReserveAsync(Guid userId, int bookId, int branchId, CancellationToken ct);
    Task<MyReservationsDto> GetMineAsync(Guid userId, CancellationToken ct);
}
