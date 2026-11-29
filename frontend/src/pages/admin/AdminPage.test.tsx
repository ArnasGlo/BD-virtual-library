import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { getWishlist } from '../../api/adminWishlist.ts'
import { getBooks } from '../../api/books.ts'
import { getCategories } from '../../api/categories.ts'
import { getAllSuggestions } from '../../api/suggestions.ts'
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

test('opens on the books tab and keeps the chosen tab in the URL', async () => {
  renderWithRouter(<AdminPage />, '/admin')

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
  renderWithRouter(<AdminPage />, '/admin?tab=suggestions')

  expect(await screen.findByText('Pasiūlymų dar nėra.')).toBeInTheDocument()
  expect(
    screen.getByRole('tab', { name: 'Pasiūlymai', selected: true }),
  ).toBeInTheDocument()
  expect(getWishlist).not.toHaveBeenCalled()
})
