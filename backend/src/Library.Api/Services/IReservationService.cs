using Library.Api.Dtos;

namespace Library.Api.Services;

public interface IReservationService
{
    Task<Result<ReservationDto>> ReserveAsync(Guid userId, int bookId, int branchId, CancellationToken ct);
    Task<Result> CancelAsync(Guid userId, int reservationId, CancellationToken ct);
    Task<Result<QueueEntryDto>> JoinQueueAsync(Guid userId, int bookId, int branchId, CancellationToken ct);
    Task<Result> LeaveQueueAsync(Guid userId, int entryId, CancellationToken ct);
    Task<MyReservationsDto> GetMineAsync(Guid userId, CancellationToken ct);

    // Run by ReservationSweepJob. Returns how many reservations expired, for the log.
    Task<int> ExpireAndPromoteAsync(CancellationToken ct);
}
