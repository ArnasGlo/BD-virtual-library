import { getMyLoans } from '../api/loans.ts'
import type { MyLoan } from '../api/loans.ts'
import { getMyReservations } from '../api/reservations.ts'
import type { MyReservations } from '../api/reservations.ts'

// Everything you hold: loans, reservations and queue places. "Mano knygos" lists them and book details shows the
// one for its title, so both load them together.
export type MyHolds = MyReservations & { loans: MyLoan[] }

export async function getMyHolds(signal?: AbortSignal): Promise<MyHolds> {
  const [loans, mine] = await Promise.all([
    getMyLoans(signal),
    getMyReservations(signal),
  ])
  return { ...mine, loans }
}
