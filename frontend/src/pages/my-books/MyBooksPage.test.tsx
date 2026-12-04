import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../api/client.ts'
import { extendLoan, getMyLoans } from '../../api/loans.ts'
import type { MyLoan } from '../../api/loans.ts'
import {
  cancelReservation,
  getMyReservations,
  leaveQueue,
} from '../../api/reservations.ts'
import type { QueueEntry, Reservation } from '../../api/reservations.ts'
import { createSuggestion, getMySuggestions } from '../../api/suggestions.ts'
import type { Suggestion } from '../../api/suggestions.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import MyBooksPage from './MyBooksPage.tsx'

vi.mock('../../api/reservations.ts')
vi.mock('../../api/loans.ts')
vi.mock('../../api/suggestions.ts')

const loan: MyLoan = {
  id: 40,
  bookId: 12,
  title: 'Metai',
  coverUrl: 'https://example.com/metai.jpg',
  branchId: 1,
  branchNameLt: 'Didlaukio g.',
  branchNameEn: 'Didlaukio g.',
  dueAt: '2026-12-26T12:30:00Z',
  status: 'Active',
  isOverdue: false,
  extensionsLeft: 2,
  canExtend: true,
}

const overdue: MyLoan = {
  ...loan,
  id: 41,
  bookId: 13,
  title: 'Anykščių šilelis',
  dueAt: '2026-11-20T09:00:00Z',
  isOverdue: true,
  canExtend: false,
}

const returned: MyLoan = {
  ...loan,
  id: 42,
  bookId: 14,
  title: 'Dievų miškas',
  status: 'ReturnPending',
  canExtend: false,
}

const reservation: Reservation = {
  id: 10,
  bookId: 30,
  title: 'A Game of Thrones',
  coverUrl: 'https://example.com/got.jpg',
  branchId: 4,
  branchNameLt: 'Elektronikos ir informatikos fakulteto biblioteka',
  branchNameEn: 'Elektronikos ir informatikos fakulteto biblioteka',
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
  branchNameEn: 'Ekonomikos fakulteto biblioteka',
  position: 2,
}

beforeEach(() => {
  vi.mocked(getMyLoans).mockResolvedValue([])
  vi.mocked(getMyReservations).mockResolvedValue({
    reservations: [reservation],
    queue: [entry],
  })
  vi.mocked(getMySuggestions).mockResolvedValue([])
})

afterEach(() => {
  vi.resetAllMocks()
})

function row(title: string) {
  return screen.getByRole('row', { name: new RegExp(title) })
}

test('lists reservations with the pickup day and queue places with the position', async () => {
  renderWithRouter(<MyBooksPage />)

  await screen.findByText('A Game of Thrones')
  const reserved = row('A Game of Thrones')
  expect(reserved).toHaveTextContent('Rezervuota')
  expect(reserved).toHaveTextContent('2026-11-25')
  expect(reserved).toHaveTextContent('kodas baigiasi K7QX')
  expect(
    within(reserved).getByRole('link', { name: 'A Game of Thrones' }),
  ).toHaveAttribute('href', '/books/30')

  const queued = row('Clean Code')
  expect(queued).toHaveTextContent('#2 eilėje')
  expect(
    within(queued).getByRole('button', { name: 'Palikti eilę' }),
  ).toBeInTheDocument()
})

test('lists loans first, in the order the backend gives, with the due date and time', async () => {
  vi.mocked(getMyLoans).mockResolvedValue([overdue, loan, returned])
  renderWithRouter(<MyBooksPage />)

  await screen.findByText('Metai')
  const titles = screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('link')[0].textContent)
  expect(titles).toEqual([
    'Anykščių šilelis',
    'Metai',
    'Dievų miškas',
    'A Game of Thrones',
    'Clean Code',
  ])

  const borrowed = row('Metai')
  expect(borrowed).toHaveTextContent('Paskolinta')
  // 12:30 UTC is 14:30 in Vilnius; nothing to pick up, so that column shows a dash.
  expect(borrowed).toHaveTextContent('2026-12-26 14:30')
  expect(borrowed).toHaveTextContent('Liko pratęsimų: 2')
  expect(borrowed).toHaveTextContent('—')
  expect(
    within(borrowed).getByRole('button', { name: 'Pratęsti' }),
  ).toBeInTheDocument()

  const late = row('Anykščių šilelis')
  expect(late).toHaveTextContent('Vėluoja')
  expect(late).toHaveTextContent('2026-11-20 11:00')
  expect(within(late).queryByRole('button')).not.toBeInTheDocument()
})

test('a returned loan waits for the librarian, with no due date or button', async () => {
  vi.mocked(getMyLoans).mockResolvedValue([returned])
  renderWithRouter(<MyBooksPage />)

  await screen.findByText('Dievų miškas')
  const waiting = row('Dievų miškas')
  expect(waiting).toHaveTextContent('Tikrinama')
  // The short label, with its full meaning on hover.
  expect(
    within(waiting).getByTitle('Grąžinta, laukia bibliotekininko patvirtinimo'),
  ).toHaveTextContent('Tikrinama')
  expect(waiting).not.toHaveTextContent('2026-12-26')
  expect(within(waiting).queryByRole('button')).not.toBeInTheDocument()
})

test('extends a loan and shows its new due date', async () => {
  vi.mocked(getMyLoans).mockResolvedValue([loan])
  vi.mocked(extendLoan).mockResolvedValue({
    ...loan,
    dueAt: '2027-01-09T12:30:00Z',
    extensionsLeft: 1,
  })
  renderWithRouter(<MyBooksPage />)

  await screen.findByText('Metai')
  fireEvent.click(
    within(row('Metai')).getByRole('button', { name: 'Pratęsti' }),
  )

  await vi.waitFor(() =>
    expect(row('Metai')).toHaveTextContent('2027-01-09 14:30'),
  )
  expect(row('Metai')).toHaveTextContent('Liko pratęsimų: 1')
  expect(extendLoan).toHaveBeenCalledWith(40)
  expect(getMyLoans).toHaveBeenCalledTimes(1)
})

test('while one loan is being extended, no other can be', async () => {
  const second: MyLoan = {
    ...loan,
    id: 43,
    bookId: 15,
    title: 'Baltaragio malūnas',
  }
  vi.mocked(getMyLoans).mockResolvedValue([loan, second])
  // Never resolves, so the first extension stays in flight.
  vi.mocked(extendLoan).mockReturnValue(new Promise(() => {}))
  renderWithRouter(<MyBooksPage />)

  await screen.findByText('Metai')
  fireEvent.click(
    within(row('Metai')).getByRole('button', { name: 'Pratęsti' }),
  )

  // Both responses would replace the list from the same old copy, so the second could undo the first.
  await vi.waitFor(() =>
    expect(
      within(row('Baltaragio malūnas')).getByRole('button', {
        name: 'Pratęsti',
      }),
    ).toBeDisabled(),
  )
})

test('when the extension is refused, says why and reloads the list', async () => {
  vi.mocked(getMyLoans).mockResolvedValue([loan])
  vi.mocked(extendLoan).mockRejectedValue(
    new ApiError(409, 'Šios knygos laukia kitas skaitytojas.'),
  )
  renderWithRouter(<MyBooksPage />)

  await screen.findByText('Metai')
  // The second load: someone queued meanwhile, so the backend no longer offers the extension.
  vi.mocked(getMyLoans).mockResolvedValue([{ ...loan, canExtend: false }])
  fireEvent.click(
    within(row('Metai')).getByRole('button', { name: 'Pratęsti' }),
  )

  expect(
    await screen.findByText('Šios knygos laukia kitas skaitytojas.'),
  ).toBeInTheDocument()
  await vi.waitFor(() =>
    expect(
      within(row('Metai')).queryByRole('button', { name: 'Pratęsti' }),
    ).not.toBeInTheDocument(),
  )
  expect(getMyLoans).toHaveBeenCalledTimes(2)
})

test('cancels a reservation after confirming and removes its row', async () => {
  vi.mocked(cancelReservation).mockResolvedValue(null)
  renderWithRouter(<MyBooksPage />)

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
  renderWithRouter(<MyBooksPage />)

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
  renderWithRouter(<MyBooksPage />)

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
  renderWithRouter(<MyBooksPage />)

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
  renderWithRouter(<MyBooksPage />)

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
  renderWithRouter(<MyBooksPage />)

  expect(
    await screen.findByText(
      'Neturite pasiskolintų ar rezervuotų knygų ir nelaukiate eilėje.',
    ),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Ieškoti knygų kataloge' }),
  ).toHaveAttribute('href', '/catalog')
})

test('shows a load error', async () => {
  vi.mocked(getMyReservations).mockRejectedValue(
    new Error('Nepavyko įkelti rezervacijų.'),
  )
  renderWithRouter(<MyBooksPage />)

  expect(
    await screen.findByText('Nepavyko įkelti rezervacijų.'),
  ).toBeInTheDocument()
})

const suggestion: Suggestion = {
  id: 3,
  title: 'Klara and the Sun',
  author: 'Kazuo Ishiguro',
  linkOrIsbn: null,
  note: null,
  status: 'AddedToWishlist',
  createdAt: '2026-11-20T10:00:00Z',
  suggestedBy: 'Ieva',
}

test('lists my suggestions with what staff did with them', async () => {
  vi.mocked(getMySuggestions).mockResolvedValue([
    suggestion,
    { ...suggestion, id: 2, title: 'Haris Poteris', status: 'Dismissed' },
    { ...suggestion, id: 1, title: 'Baltaragio malūnas', status: 'New' },
  ])
  renderWithRouter(<MyBooksPage />)

  await screen.findByText('Klara and the Sun')
  expect(row('Klara and the Sun')).toHaveTextContent('Įtrauktas į sąrašą')
  expect(row('Klara and the Sun')).toHaveTextContent('2026-11-20')
  expect(row('Haris Poteris')).toHaveTextContent('Atmestas')
  expect(row('Baltaragio malūnas')).toHaveTextContent('Naujas')
})

test('a new suggestion appears at the top of my suggestions', async () => {
  vi.mocked(getMySuggestions).mockResolvedValue([suggestion])
  vi.mocked(createSuggestion).mockResolvedValue({
    ...suggestion,
    id: 4,
    title: 'Baltaragio malūnas',
    author: null,
    status: 'New',
  })
  renderWithRouter(<MyBooksPage />)

  await screen.findByText('Klara and the Sun')
  fireEvent.click(screen.getByRole('button', { name: 'Pasiūlyti knygą' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText(/Pavadinimas/), {
    target: { value: 'Baltaragio malūnas' },
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Pasiūlyti' }))

  await vi.waitFor(() =>
    expect(row('Baltaragio malūnas')).toHaveTextContent('Naujas'),
  )
  const section = screen.getByRole('heading', { name: 'Mano pasiūlymai' })
    .parentElement!.parentElement!
  const titles = within(section)
    .getAllByRole('row')
    .slice(1)
    .map((r) => r.textContent)
  expect(titles[0]).toContain('Baltaragio malūnas')
  expect(titles[1]).toContain('Klara and the Sun')
})

test('a failed suggestions load does not hide my loans', async () => {
  vi.mocked(getMySuggestions).mockRejectedValue(
    new Error('Nepavyko įkelti pasiūlymų.'),
  )
  renderWithRouter(<MyBooksPage />)

  expect(
    await screen.findByText('Nepavyko įkelti pasiūlymų.'),
  ).toBeInTheDocument()
  expect(row('A Game of Thrones')).toBeInTheDocument()
})
