import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Route, Routes } from 'react-router'
import { getBook } from '../../api/books.ts'
import type { BookDetails } from '../../api/books.ts'
import { ApiError } from '../../api/client.ts'
import { getMyLoans } from '../../api/loans.ts'
import { getMyReservations, reserve } from '../../api/reservations.ts'
import type { UserRole } from '../../api/users.ts'
import { AuthContext } from '../../auth/useAuth.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import BookDetailsPage from './BookDetailsPage.tsx'

vi.mock('../../api/books.ts')
vi.mock('../../api/reservations.ts')
vi.mock('../../api/loans.ts')

const book: BookDetails = {
  id: 7,
  title: 'Altorių šešėly',
  author: 'Vincas Mykolaitis-Putinas',
  isbn: null,
  year: 1933,
  language: 'Lt',
  description: null,
  coverUrl: 'https://example.com/cover.jpg',
  category: { id: 1, nameLt: 'Grožinė literatūra', nameEn: 'Fiction' },
  branches: [
    {
      branchId: 1,
      nameLt: 'Didlaukio g.',
      nameEn: 'Didlaukio St.',
      address: 'Didlaukio g. 49, Vilnius',
      freeCopies: 1,
      totalCopies: 2,
    },
    {
      branchId: 2,
      nameLt: 'Saltoniškių g.',
      nameEn: 'Saltoniskiu St.',
      address: 'Saltoniškių g. 58, Vilnius',
      freeCopies: 0,
      totalCopies: 1,
    },
  ],
}

beforeEach(() => {
  vi.mocked(getBook).mockResolvedValue(book)
  vi.mocked(getMyLoans).mockResolvedValue([])
  vi.mocked(getMyReservations).mockResolvedValue({
    reservations: [],
    queue: [],
  })
})

afterEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
})

function renderPage(role: UserRole = 'Reader') {
  renderWithRouter(
    <AuthContext.Provider
      value={{
        user: { id: '1', email: 'ieva@example.com', displayName: 'Ieva', role },
        signOut: vi.fn(),
      }}
    >
      <Routes>
        <Route path="books/:id" element={<BookDetailsPage />} />
      </Routes>
    </AuthContext.Provider>,
    '/books/7',
  )
}

test('preselects your branch and labels the button by its free copies', async () => {
  localStorage.setItem('viko-library.branch', '2')
  renderPage()

  expect(
    await screen.findByRole('radio', { name: /Saltoniškių/ }),
  ).toBeChecked()
  expect(
    await screen.findByRole('button', { name: 'Stoti į eilę' }),
  ).toBeEnabled()

  fireEvent.click(screen.getByRole('radio', { name: /Didlaukio/ }))

  expect(screen.getByRole('button', { name: 'Rezervuoti' })).toBeEnabled()
})

test('after reserving, the copy is taken and the reservation is shown', async () => {
  vi.mocked(reserve).mockResolvedValue({
    id: 10,
    bookId: 7,
    title: book.title,
    coverUrl: book.coverUrl,
    branchId: 1,
    branchNameLt: 'Didlaukio g.',
    branchNameEn: 'Didlaukio g.',
    expiresAt: '2026-11-26T00:00:00+02:00',
    copyCodeTail: 'K7QX',
  })
  renderPage()

  const button = await screen.findByRole('button', { name: 'Rezervuoti' })
  await vi.waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)

  expect(await screen.findByText('Knyga rezervuota')).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: /Didlaukio/ })).toHaveTextContent(
    'Visi 2 užimti',
  )
  expect(reserve).toHaveBeenCalledWith(7, 1)
})

test('after someone else took the last copy, the button offers the queue', async () => {
  vi.mocked(getBook)
    .mockResolvedValueOnce(book)
    .mockResolvedValueOnce({
      ...book,
      branches: book.branches.map((b) =>
        b.branchId === 1 ? { ...b, freeCopies: 0 } : b,
      ),
    })
  vi.mocked(reserve).mockRejectedValue(
    new ApiError(
      409,
      'Paskutinį laisvą egzempliorių ką tik rezervavo kitas skaitytojas.',
    ),
  )
  renderPage()

  const button = await screen.findByRole('button', { name: 'Rezervuoti' })
  await vi.waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)

  expect(
    await screen.findByRole('button', { name: 'Stoti į eilę' }),
  ).toBeInTheDocument()
  expect(getBook).toHaveBeenCalledTimes(2)
  expect(getMyReservations).toHaveBeenCalledTimes(2)
})

test('readers get no QR labels or edit button', async () => {
  renderPage()

  await screen.findByRole('heading', { name: book.title })
  expect(
    screen.queryByRole('button', { name: 'QR lipdukai' }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('link', { name: 'Redaguoti knygą' }),
  ).not.toBeInTheDocument()
})

test('staff can open the book in the admin form', async () => {
  renderPage('Admin')

  expect(
    await screen.findByRole('link', { name: 'Redaguoti knygą' }),
  ).toHaveAttribute('href', '/admin/books/7')
})

test('staff pick branches and open the label sheet for them', async () => {
  renderPage('Librarian')

  fireEvent.click(await screen.findByRole('button', { name: 'QR lipdukai' }))
  const dialog = await screen.findByRole('dialog')
  expect(
    within(dialog).getByRole('checkbox', { name: 'Didlaukio g. · 2 egz.' }),
  ).toBeChecked()
  fireEvent.click(
    within(dialog).getByRole('checkbox', { name: 'Saltoniškių g. · 1 egz.' }),
  )
  fireEvent.click(within(dialog).getByRole('button', { name: 'Generuoti' }))

  expect(screen.getByTestId('location')).toHaveTextContent(
    '/books/7/labels?branch=1',
  )
})

test('with no branch chosen, nothing can be generated', async () => {
  renderPage('Admin')

  fireEvent.click(await screen.findByRole('button', { name: 'QR lipdukai' }))
  const dialog = await screen.findByRole('dialog')
  for (const checkbox of within(dialog).getAllByRole('checkbox')) {
    fireEvent.click(checkbox)
  }

  expect(
    within(dialog).getByRole('button', { name: 'Generuoti' }),
  ).toBeDisabled()
})
