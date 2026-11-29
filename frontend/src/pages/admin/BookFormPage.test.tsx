import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Route, Routes } from 'react-router'
import {
  createBook,
  deleteBook,
  getAdminBook,
  getBookCopies,
  lookupIsbn,
  updateBook,
} from '../../api/adminBooks.ts'
import type { AdminBook } from '../../api/adminBooks.ts'
import { getBranches } from '../../api/branches.ts'
import { getCategories } from '../../api/categories.ts'
import { ApiError } from '../../api/client.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import BookFormPage from './BookFormPage.tsx'

vi.mock('../../api/adminBooks.ts')
vi.mock('../../api/branches.ts')
vi.mock('../../api/categories.ts')

const book: AdminBook = {
  id: 7,
  title: 'Altorių šešėly',
  author: 'Vincas Mykolaitis-Putinas',
  isbn: '9785417005656',
  year: 1933,
  language: 'Lt',
  categoryId: 3,
  description: null,
  coverUrl: '/api/books/7/cover?v=abcd1234',
  coverStored: true,
  canDelete: true,
}

beforeEach(() => {
  vi.mocked(getCategories).mockResolvedValue([
    { id: 3, nameLt: 'Lietuvių literatūra', nameEn: 'Lithuanian literature' },
  ])
  vi.mocked(getAdminBook).mockResolvedValue(book)
  vi.mocked(getBookCopies).mockResolvedValue({
    bookId: 7,
    title: book.title,
    copies: [],
  })
  vi.mocked(getBranches).mockResolvedValue([])
})

afterEach(() => {
  vi.resetAllMocks()
})

function renderPage(url: string) {
  renderWithRouter(
    <Routes>
      <Route path="admin/books/new" element={<BookFormPage key="new" />} />
      <Route path="admin/books/:id" element={<BookFormPage key="edit" />} />
    </Routes>,
    url,
  )
}

function field(name: string) {
  return screen.getByRole('textbox', { name: new RegExp(`^${name}`) })
}

async function chooseCategory() {
  fireEvent.click(screen.getByRole('combobox', { name: /^Kategorija/ }))
  fireEvent.click(
    await screen.findByRole('option', {
      name: 'Lietuvių literatūra',
      // Counted as hidden while the dropdown animates in.
      hidden: true,
    }),
  )
}

test('fills a new book from the ISBN and saves it with the Google cover', async () => {
  vi.mocked(lookupIsbn).mockResolvedValue({
    title: 'Project Hail Mary',
    author: 'Andy Weir',
    year: 2021,
    coverUrl: 'https://books.google.com/cover.jpg',
  })
  vi.mocked(createBook).mockResolvedValue({ ...book, id: 9 })
  renderPage('/admin/books/new')

  await screen.findByRole('heading', { name: 'Nauja knyga' })
  fireEvent.change(field('ISBN'), { target: { value: '978-0-593-13520-4' } })
  fireEvent.click(screen.getByRole('button', { name: 'Užpildyti pagal ISBN' }))
  await waitFor(() =>
    expect(field('Pavadinimas')).toHaveValue('Project Hail Mary'),
  )
  expect(field('Autorius')).toHaveValue('Andy Weir')
  await chooseCategory()
  fireEvent.click(screen.getByRole('button', { name: 'Sukurti knygą' }))

  await waitFor(() =>
    expect(createBook).toHaveBeenCalledWith(
      {
        title: 'Project Hail Mary',
        author: 'Andy Weir',
        isbn: '9780593135204',
        year: 2021,
        language: 'Lt',
        categoryId: 3,
        description: null,
      },
      { kind: 'isbn' },
    ),
  )
  // Lands on the new book's page, where copies can be added.
  expect(await screen.findByText(/Knyga sukurta/)).toBeInTheDocument()
  expect(screen.getByTestId('location')).toHaveTextContent('/admin/books/9')
})

test('checks the fields before sending anything', async () => {
  renderPage('/admin/books/new')
  await screen.findByRole('heading', { name: 'Nauja knyga' })

  fireEvent.click(screen.getByRole('button', { name: 'Sukurti knygą' }))

  expect(await screen.findByText('Įveskite pavadinimą.')).toBeInTheDocument()
  expect(screen.getByText('Įveskite autorių.')).toBeInTheDocument()
  expect(screen.getByText('Pasirinkite kategoriją.')).toBeInTheDocument()
  // The default cover source is Google Books, which needs an ISBN.
  expect(
    screen.getByText('Viršeliui iš Google Books reikia ISBN.'),
  ).toBeInTheDocument()
  expect(createBook).not.toHaveBeenCalled()
})

test('a cover link must be https', async () => {
  renderPage('/admin/books/new')
  await screen.findByRole('heading', { name: 'Nauja knyga' })
  fireEvent.click(screen.getByRole('radio', { name: 'Nuoroda' }))

  fireEvent.change(field('Viršelio nuoroda'), {
    target: { value: 'http://x.lt/a.jpg' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Sukurti knygą' }))

  expect(
    await screen.findByText('Nuoroda turi prasidėti https://.'),
  ).toBeInTheDocument()
  expect(createBook).not.toHaveBeenCalled()
})

test('editing keeps the stored cover unless another is chosen', async () => {
  vi.mocked(updateBook).mockResolvedValue({ ...book, title: 'Pataisyta' })
  renderPage('/admin/books/7')

  await waitFor(() =>
    expect(field('Pavadinimas')).toHaveValue('Altorių šešėly'),
  )
  expect(screen.getByRole('radio', { name: 'Palikti dabartinį' })).toBeChecked()
  fireEvent.change(field('Pavadinimas'), { target: { value: 'Pataisyta' } })
  fireEvent.click(screen.getByRole('button', { name: 'Išsaugoti' }))

  await waitFor(() =>
    expect(updateBook).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ title: 'Pataisyta', categoryId: 3 }),
      { kind: 'keep' },
    ),
  )
  expect(await screen.findByText('Pakeitimai išsaugoti.')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Pataisyta' })).toBeInTheDocument()
})

test('an uploaded file is sent as the cover', async () => {
  vi.mocked(updateBook).mockResolvedValue(book)
  renderPage('/admin/books/7')
  await waitFor(() =>
    expect(field('Pavadinimas')).toHaveValue('Altorių šešėly'),
  )
  fireEvent.click(screen.getByRole('radio', { name: 'Įkelti failą' }))
  const file = new File(['png'], 'cover.png', { type: 'image/png' })

  const input = document.querySelector('input[type="file"]') as HTMLInputElement
  fireEvent.change(input, { target: { files: [file] } })
  fireEvent.click(screen.getByRole('button', { name: 'Išsaugoti' }))

  await waitFor(() =>
    expect(updateBook).toHaveBeenCalledWith(7, expect.anything(), {
      kind: 'file',
      file,
    }),
  )
})

test('shows why the server refused the save', async () => {
  vi.mocked(updateBook).mockRejectedValue(
    new ApiError(409, 'Knyga su tokiu ISBN kataloge jau yra.'),
  )
  renderPage('/admin/books/7')
  await waitFor(() =>
    expect(field('Pavadinimas')).toHaveValue('Altorių šešėly'),
  )

  fireEvent.click(screen.getByRole('button', { name: 'Išsaugoti' }))

  expect(
    await screen.findByText('Knyga su tokiu ISBN kataloge jau yra.'),
  ).toBeInTheDocument()
})

test('a book without copies can be deleted after confirming', async () => {
  vi.mocked(deleteBook).mockResolvedValue(null)
  renderPage('/admin/books/7')

  fireEvent.click(await screen.findByRole('button', { name: 'Ištrinti knygą' }))
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Ištrinti',
    }),
  )

  await waitFor(() =>
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/admin?tab=books',
    ),
  )
  expect(deleteBook).toHaveBeenCalledWith(7)
})

test('a book with copies offers no delete', async () => {
  vi.mocked(getAdminBook).mockResolvedValue({ ...book, canDelete: false })
  renderPage('/admin/books/7')

  await screen.findByRole('heading', { name: 'Altorių šešėly' })
  expect(
    screen.queryByRole('button', { name: 'Ištrinti knygą' }),
  ).not.toBeInTheDocument()
})

test('an unknown book is shown as not found', async () => {
  vi.mocked(getAdminBook).mockRejectedValue(new ApiError(404, 'Knyga nerasta.'))
  renderPage('/admin/books/999')

  expect(
    await screen.findByRole('heading', { name: 'Knyga nerasta' }),
  ).toBeInTheDocument()
})
