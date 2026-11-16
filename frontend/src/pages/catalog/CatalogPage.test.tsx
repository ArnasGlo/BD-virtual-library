import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { getBooks } from '../../api/books.ts'
import type { BookListItem } from '../../api/books.ts'
import { ApiError } from '../../api/client.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import CatalogPage from './CatalogPage.tsx'

vi.mock('../../api/books.ts')

const book: BookListItem = {
  id: 7,
  title: 'Altorių šešėly',
  author: 'Vincas Mykolaitis-Putinas',
  coverUrl: 'https://example.com/cover.jpg',
  language: 'Lt',
  categoryId: 1,
  freeCopies: 2,
}

function page(items: BookListItem[]) {
  return { items, page: 1, pageSize: 24, totalCount: items.length }
}

beforeEach(() => {
  vi.mocked(getBooks).mockResolvedValue(page([book]))
})

afterEach(() => {
  vi.mocked(getBooks).mockReset()
  localStorage.clear()
})

test('loads books with the filters from the URL and the selected branch', async () => {
  localStorage.setItem('viko-library.branch', '3')

  renderWithRouter(
    <CatalogPage />,
    '/?search=putinas&category=5&language=Lt&available=true&sort=Author&page=2',
  )

  expect(await screen.findByText('Altorių šešėly')).toBeInTheDocument()
  expect(getBooks).toHaveBeenCalledWith(
    {
      search: 'putinas',
      categoryId: 5,
      language: 'Lt',
      branchId: 3,
      availableOnly: true,
      sort: 'Author',
      page: 2,
      pageSize: 24,
    },
    expect.any(AbortSignal),
  )
})

test('ignores unknown values in the URL', async () => {
  renderWithRouter(<CatalogPage />, '/?language=xx&sort=Rating&page=-1')

  await screen.findByText('Altorių šešėly')
  expect(getBooks).toHaveBeenCalledWith(
    expect.objectContaining({
      language: undefined,
      sort: 'Title',
      page: 1,
      branchId: undefined,
    }),
    expect.any(AbortSignal),
  )
})

test('shows how many books were found', async () => {
  renderWithRouter(<CatalogPage />)

  expect(await screen.findByText('Rasta knygų: 1')).toBeInTheDocument()
})

test('a page past the end still offers the pagination', async () => {
  vi.mocked(getBooks).mockResolvedValue({
    items: [],
    page: 5,
    pageSize: 24,
    totalCount: 30,
  })

  renderWithRouter(<CatalogPage />, '/?page=5')

  expect(await screen.findByText('Rasta knygų: 30')).toBeInTheDocument()
  expect(screen.queryByText('Knygų nerasta.')).not.toBeInTheDocument()
})

test('says when nothing matches', async () => {
  vi.mocked(getBooks).mockResolvedValue(page([]))

  renderWithRouter(<CatalogPage />)

  expect(await screen.findByText('Knygų nerasta.')).toBeInTheDocument()
})

test('shows the error when books fail to load', async () => {
  vi.mocked(getBooks).mockRejectedValue(
    new ApiError(500, 'Nepavyko įkelti knygų.'),
  )

  renderWithRouter(<CatalogPage />)

  expect(await screen.findByText('Nepavyko įkelti knygų.')).toBeInTheDocument()
})

test('changing a filter goes back to the first page', async () => {
  renderWithRouter(<CatalogPage />, '/?page=3')
  await screen.findByText('Altorių šešėly')

  fireEvent.click(screen.getByRole('switch', { name: 'Tik laisvos' }))

  await waitFor(() =>
    expect(screen.getByTestId('location')).toHaveTextContent(
      /^\/\?available=true$/,
    ),
  )
  expect(getBooks).toHaveBeenLastCalledWith(
    expect.objectContaining({ availableOnly: true, page: 1 }),
    expect.any(AbortSignal),
  )
})
