import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../api/client.ts'
import {
  cancelReservation,
  getMyReservations,
  leaveQueue,
} from '../../api/reservations.ts'
import type { QueueEntry, Reservation } from '../../api/reservations.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import ReservationsPage from './ReservationsPage.tsx'

vi.mock('../../api/reservations.ts')

const reservation: Reservation = {
  id: 10,
  bookId: 30,
  title: 'A Game of Thrones',
  coverUrl: 'https://example.com/got.jpg',
  branchId: 4,
  branchNameLt: 'Elektronikos ir informatikos fakulteto biblioteka',
  expiresAt: '2026-11-26T00:00:00+02:00',
  copyCodeTail: 'K7QX',
}

const entry: QueueEntry = {
  id: 20,
  bookId: 71,
  title: 'Clean Code',
  coverUrl: 'https://example.com/clean-code.jpg',
  branchId: 2,
  branchNameLt: 'Ekonomikos fakulteto biblioteka',
  position: 2,
}

beforeEach(() => {
  vi.mocked(getMyReservations).mockResolvedValue({
    reservations: [reservation],
    queue: [entry],
  })
})

afterEach(() => {
  vi.resetAllMocks()
})

function row(title: string) {
  return screen.getByRole('row', { name: new RegExp(title) })
}

test('lists reservations with the pickup day and queue places with the position', async () => {
  renderWithRouter(<ReservationsPage />)

  await screen.findByText('A Game of Thrones')
  const reserved = row('A Game of Thrones')
  expect(reserved).toHaveTextContent('Rezervuota')
  expect(reserved).toHaveTextContent('2026-11-25')
  expect(reserved).toHaveTextContent('kodas baigiasi K7QX')
  expect(
    within(reserved).getByRole('link', { name: 'A Game of Thrones' }),
  ).toHaveAttribute('href', '/books/30')

  const queued = row('Clean Code')
  expect(queued).toHaveTextContent('Eilėje: 2')
  expect(
    within(queued).getByRole('button', { name: 'Palikti eilę' }),
  ).toBeInTheDocument()
})

test('cancels a reservation after confirming and removes its row', async () => {
  vi.mocked(cancelReservation).mockResolvedValue(null)
  renderWithRouter(<ReservationsPage />)

  await screen.findByText('A Game of Thrones')
  fireEvent.click(
    within(row('A Game of Thrones')).getByRole('button', { name: 'Atšaukti' }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: 'Atšaukti rezervaciją' }),
  )

  await vi.waitFor(() =>
    expect(
      screen.queryByRole('row', { name: /A Game of Thrones/ }),
    ).not.toBeInTheDocument(),
  )
  expect(cancelReservation).toHaveBeenCalledWith(10)
  expect(row('Clean Code')).toBeInTheDocument()
})

test('leaves the queue after confirming', async () => {
  vi.mocked(leaveQueue).mockResolvedValue(null)
  renderWithRouter(<ReservationsPage />)

  await screen.findByText('Clean Code')
  fireEvent.click(
    within(row('Clean Code')).getByRole('button', { name: 'Palikti eilę' }),
  )
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Palikti eilę' }))

  await vi.waitFor(() => expect(leaveQueue).toHaveBeenCalledWith(20))
  await vi.waitFor(() =>
    expect(
      screen.queryByRole('row', { name: /Clean Code/ }),
    ).not.toBeInTheDocument(),
  )
})

test('keeps the row and shows why when cancelling fails', async () => {
  vi.mocked(cancelReservation).mockRejectedValue(
    new ApiError(409, 'Ši rezervacija jau nebegalioja.'),
  )
  renderWithRouter(<ReservationsPage />)

  await screen.findByText('A Game of Thrones')
  fireEvent.click(
    within(row('A Game of Thrones')).getByRole('button', { name: 'Atšaukti' }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: 'Atšaukti rezervaciją' }),
  )

  expect(
    await screen.findByText('Ši rezervacija jau nebegalioja.'),
  ).toBeInTheDocument()
  expect(row('A Game of Thrones')).toBeInTheDocument()
})

test('stays open while the request runs', async () => {
  // Never resolves, so the request stays in flight.
  vi.mocked(cancelReservation).mockReturnValue(new Promise(() => {}))
  renderWithRouter(<ReservationsPage />)

  await screen.findByText('A Game of Thrones')
  fireEvent.click(
    within(row('A Game of Thrones')).getByRole('button', { name: 'Atšaukti' }),
  )
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Atšaukti rezervaciją' }),
  )
  fireEvent.keyDown(dialog, { key: 'Escape' })

  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(within(dialog).getByRole('button', { name: 'Grįžti' })).toBeDisabled()
})

test('reloads the list when the row is outdated on the server', async () => {
  vi.mocked(cancelReservation).mockRejectedValue(
    new ApiError(409, 'Ši rezervacija jau nebegalioja.'),
  )
  renderWithRouter(<ReservationsPage />)

  await screen.findByText('A Game of Thrones')
  // The second load: the sweep has expired the reservation meanwhile.
  vi.mocked(getMyReservations).mockResolvedValue({
    reservations: [],
    queue: [entry],
  })
  fireEvent.click(
    within(row('A Game of Thrones')).getByRole('button', { name: 'Atšaukti' }),
  )
  fireEvent.click(
    await screen.findByRole('button', { name: 'Atšaukti rezervaciją' }),
  )

  await vi.waitFor(() =>
    expect(
      screen.queryByRole('row', { name: /A Game of Thrones/ }),
    ).not.toBeInTheDocument(),
  )
  expect(getMyReservations).toHaveBeenCalledTimes(2)
})

test('says when you hold nothing', async () => {
  vi.mocked(getMyReservations).mockResolvedValue({
    reservations: [],
    queue: [],
  })
  renderWithRouter(<ReservationsPage />)

  expect(
    await screen.findByText('Neturite rezervacijų ir nelaukiate eilėje.'),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Ieškoti knygų kataloge' }),
  ).toHaveAttribute('href', '/')
})

test('shows a load error', async () => {
  vi.mocked(getMyReservations).mockRejectedValue(
    new Error('Nepavyko įkelti rezervacijų.'),
  )
  renderWithRouter(<ReservationsPage />)

  expect(
    await screen.findByText('Nepavyko įkelti rezervacijų.'),
  ).toBeInTheDocument()
})
