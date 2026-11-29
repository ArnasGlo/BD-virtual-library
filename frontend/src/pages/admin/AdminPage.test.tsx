import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { getWishlist } from '../../api/adminWishlist.ts'
import { getBooks } from '../../api/books.ts'
import { getCategories } from '../../api/categories.ts'
import { getAllSuggestions } from '../../api/suggestions.ts'
import type { UserRole } from '../../api/users.ts'
import { AuthContext } from '../../auth/useAuth.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import AdminPage from './AdminPage.tsx'

vi.mock('../../api/adminWishlist.ts')
vi.mock('../../api/books.ts')
vi.mock('../../api/categories.ts')
vi.mock('../../api/suggestions.ts')

beforeEach(() => {
  vi.mocked(getWishlist).mockResolvedValue([])
  vi.mocked(getBooks).mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 20,
    totalCount: 0,
  })
  vi.mocked(getCategories).mockResolvedValue([])
  vi.mocked(getAllSuggestions).mockResolvedValue([])
})

afterEach(() => {
  vi.resetAllMocks()
})

function renderPage(url: string, role: UserRole = 'Librarian') {
  renderWithRouter(
    <AuthContext.Provider
      value={{
        user: { id: '1', email: 'ona@example.com', displayName: 'Ona', role },
        signOut: vi.fn(),
      }}
    >
      <AdminPage />
    </AuthContext.Provider>,
    url,
  )
}

test('opens on the books tab and keeps the chosen tab in the URL', async () => {
  renderPage('/admin')

  expect(await screen.findByText('Knygų nerasta.')).toBeInTheDocument()
  expect(getWishlist).not.toHaveBeenCalled()
  expect(getAllSuggestions).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('tab', { name: 'Pasiūlymai' }))

  expect(await screen.findByText('Pasiūlymų dar nėra.')).toBeInTheDocument()
  expect(screen.getByTestId('location')).toHaveTextContent(
    '/admin?tab=suggestions',
  )
})

test('a link to the suggestions tab opens it directly', async () => {
  renderPage('/admin?tab=suggestions')

  expect(await screen.findByText('Pasiūlymų dar nėra.')).toBeInTheDocument()
  expect(
    screen.getByRole('tab', { name: 'Pasiūlymai', selected: true }),
  ).toBeInTheDocument()
  expect(getWishlist).not.toHaveBeenCalled()
})

test('librarians get no users tab, even from a link', async () => {
  renderPage('/admin?tab=users')

  expect(await screen.findByText('Knygų nerasta.')).toBeInTheDocument()
  expect(
    screen.queryByRole('tab', { name: 'Naudotojai' }),
  ).not.toBeInTheDocument()
})

test('admins see the users tab', async () => {
  renderPage('/admin', 'Admin')

  expect(
    await screen.findByRole('tab', { name: 'Naudotojai' }),
  ).toBeInTheDocument()
})
