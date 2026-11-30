import { apiFetch } from './client.ts'

// Mirrors ReservationDto in the backend.
export type Reservation = {
  id: number
  bookId: number
  title: string
  coverUrl: string
  branchId: number
  branchNameLt: string
  branchNameEn: string
  // Vilnius midnight after the last pickup day (see formatPickupDeadline).
  expiresAt: string
  // Last 4 characters of the reserved copy's code, to find it on the shelf.
  copyCodeTail: string
}

// Mirrors QueueEntryDto in the backend. Position 1 is next in line.
export type QueueEntry = {
  id: number
  bookId: number
  title: string
  coverUrl: string
  branchId: number
  branchNameLt: string
  branchNameEn: string
  position: number
}

// Mirrors MyReservationsDto in the backend.
export type MyReservations = {
  reservations: Reservation[]
  queue: QueueEntry[]
}

export function getMyReservations(signal?: AbortSignal) {
  return apiFetch<MyReservations>(
    '/api/reservations/mine',
    { signal },
    'api.getMyReservations',
  )
}

export function reserve(bookId: number, branchId: number) {
  return apiFetch<Reservation>(
    '/api/reservations',
    { method: 'POST', body: JSON.stringify({ bookId, branchId }) },
    'api.reserve',
  )
}

export function cancelReservation(id: number) {
  return apiFetch<null>(
    `/api/reservations/${id}/cancel`,
    { method: 'POST' },
    'api.cancelReservation',
  )
}

export function joinQueue(bookId: number, branchId: number) {
  return apiFetch<QueueEntry>(
    '/api/queue',
    { method: 'POST', body: JSON.stringify({ bookId, branchId }) },
    'api.joinQueue',
  )
}

export function leaveQueue(id: number) {
  return apiFetch<null>(
    `/api/queue/${id}`,
    { method: 'DELETE' },
    'api.leaveQueue',
  )
}
