namespace Library.Api.Dtos;

public record MyReservationsDto(IReadOnlyList<ReservationDto> Reservations, IReadOnlyList<QueueEntryDto> Queue);
