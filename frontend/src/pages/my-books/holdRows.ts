import type { MyLoan } from '../../api/loans.ts'
import type { QueueEntry, Reservation } from '../../api/reservations.ts'
import type { MyHolds } from '../../components/myHolds.ts'

// One table row: a loan (you have the book), a reservation (a copy waits for you) or a queue place (you wait).
export type HoldRow =
  | { kind: 'loan'; hold: MyLoan }
  | { kind: 'reservation'; hold: Reservation }
  | { kind: 'queue'; hold: QueueEntry }

// The rows you can give up here: a reservation is cancelled, a queue place is left. A loan ends by returning the book.
export type CancellableRow = Exclude<HoldRow, { kind: 'loan' }>

// Loans first, in the backend's order (overdue and soonest due on top), then reservations, then queue places.
export function toRows(holds: MyHolds): HoldRow[] {
  return [
    ...holds.loans.map((hold) => ({ kind: 'loan' as const, hold })),
    ...holds.reservations.map((hold) => ({
      kind: 'reservation' as const,
      hold,
    })),
    ...holds.queue.map((hold) => ({ kind: 'queue' as const, hold })),
  ]
}

// Your other rows can't change when one goes: each row is a different title.
export function withoutRow(holds: MyHolds, row: CancellableRow): MyHolds {
  return row.kind === 'reservation'
    ? {
        ...holds,
        reservations: holds.reservations.filter((r) => r.id !== row.hold.id),
      }
    : { ...holds, queue: holds.queue.filter((q) => q.id !== row.hold.id) }
}

// After an extension: the same loan with its new due date and extensions left.
export function withLoan(holds: MyHolds, loan: MyLoan): MyHolds {
  return {
    ...holds,
    loans: holds.loans.map((l) => (l.id === loan.id ? loan : l)),
  }
}
