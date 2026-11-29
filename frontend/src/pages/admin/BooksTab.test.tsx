import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { getBooks } from '../../api/books.ts'
import type { BookListItem } from '../../api/books.ts'
import { getCategories } from '../../api/categories.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import BooksTab from './BooksTab.tsx'

vi.mock('../../api/books.ts')
vi.mock('../../api/categories.ts')

const book: BookListItem = {
  id: 7,
  title: 'Altorių šešėly',
  author: 'Vincas Mykolaitis-Putinas',
  coverUrl: 'https://example.com/7.jpg',
  language: 'Lt',
  categoryId: 3,
  freeCopies: 2,
}

beforeEach(() => {
  vi.mocked(getBooks).mockResolvedValue({
    items: [book],
    page: 1,
    pageSize: 20,
    totalCount: 1,
  })
  vi.mocked(getCategories).mockResolvedValue([
    { id: 3, nameLt: 'Lietuvių literatūra', nameEn: 'Lithuanian literature' },
  ])
})

afterEach(() => {
  vi.resetAllMocks()
})

test('lists books with their category and links to the form', async () => {
  renderWithRouter(<BooksTab />)

  const row = (await screen.findByText('Altorių šešėly')).closest('tr')!
  expect(row).toHaveTextContent('Lietuvių literatūra')
  expect(row).toHaveTextContent('Lietuvių')
  expect(screen.getByRole('link', { name: 'Redaguoti' })).toHaveAttribute(
    'href',
    '/admin/books/7',
  )
  expect(screen.getByRole('link', { name: 'Nauja knyga' })).toHaveAttribute(
    'href',
    '/admin/books/new',
  )
})

test('searches from the first page', async () => {
  renderWithRouter(<BooksTab />)
  await screen.findByText('Altorių šešėly')

  fireEvent.change(
    screen.getByRole('textbox', {
      name: 'Ieškoti pagal pavadinimą ar autorių',
    }),
    { target: { value: ' putinas ' } },
  )

  await waitFor(() =>
    expect(getBooks).toHaveBeenLastCalledWith(
      { search: 'putinas', page: 1, pageSize: 20 },
      expect.any(AbortSignal),
    ),
  )
})
