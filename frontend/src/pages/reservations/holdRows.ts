import type {
  MyReservations,
  QueueEntry,
  Reservation,
} from '../../api/reservations.ts'

// One table row: a reservation (a copy waits for you) or a queue place (you wait for a copy).
export type HoldRow =
  | { kind: 'reservation'; hold: Reservation }
  | { kind: 'queue'; hold: QueueEntry }

export function toRows(mine: MyReservations): HoldRow[] {
  return [
    ...mine.reservations.map((hold) => ({
      kind: 'reservation' as const,
      hold,
    })),
    ...mine.queue.map((hold) => ({ kind: 'queue' as const, hold })),
  ]
}

// Your other rows can't change when one goes: each row is a different title.
export function withoutRow(mine: MyReservations, row: HoldRow): MyReservations {
  return row.kind === 'reservation'
    ? {
        ...mine,
        reservations: mine.reservations.filter((r) => r.id !== row.hold.id),
      }
    : { ...mine, queue: mine.queue.filter((q) => q.id !== row.hold.id) }
}
