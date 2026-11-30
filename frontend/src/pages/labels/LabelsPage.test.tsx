import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Route, Routes } from 'react-router'
import { getBookCopies } from '../../api/adminBooks.ts'
import type { BookCopies } from '../../api/adminBooks.ts'
import { ApiError } from '../../api/client.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import LabelsPage from './LabelsPage.tsx'

vi.mock('../../api/adminBooks.ts')

const copies: BookCopies = {
  bookId: 7,
  title: 'Altorių šešėly',
  copies: [
    {
      id: 1,
      code: 'K7QX2ABC3DEF4GHJ',
      branchId: 1,
      branchNameLt: 'Didlaukio g.',
      branchNameEn: 'Didlaukio g.',
      state: 'Available',
      canDelete: false,
    },
    {
      id: 2,
      code: 'ABCD2345EFGH6789',
      branchId: 1,
      branchNameLt: 'Didlaukio g.',
      branchNameEn: 'Didlaukio g.',
      state: 'Borrowed',
      canDelete: false,
    },
    {
      id: 3,
      code: 'LOST2345EFGH6789',
      branchId: 1,
      branchNameLt: 'Didlaukio g.',
      branchNameEn: 'Didlaukio g.',
      state: 'Lost',
      canDelete: false,
    },
    {
      id: 4,
      code: 'SALT2345EFGH6789',
      branchId: 2,
      branchNameLt: 'Saltoniškių g.',
      branchNameEn: 'Saltoniškių g.',
      state: 'Available',
      canDelete: false,
    },
  ],
}

beforeEach(() => {
  vi.mocked(getBookCopies).mockResolvedValue(copies)
})

afterEach(() => {
  vi.resetAllMocks()
})

function renderPage(url: string) {
  renderWithRouter(
    <Routes>
      <Route path="books/:id/labels" element={<LabelsPage />} />
    </Routes>,
    url,
  )
}

function labels() {
  return screen.queryAllByRole('article')
}

test('prints a label for every copy of the chosen branches', async () => {
  renderPage('/books/7/labels?branch=1')

  await screen.findByRole('heading', { name: 'QR lipdukai: Altorių šešėly' })
  expect(getBookCopies).toHaveBeenCalledWith(7, expect.any(AbortSignal))
  // The other branch's copy and the Lost one are left out; the borrowed one gets its label.
  expect(labels()).toHaveLength(2)
  const [first, second] = labels()
  expect(first).toHaveTextContent('K7QX-2ABC-3DEF-4GHJ')
  expect(first).toHaveTextContent('Didlaukio g.')
  expect(first).toHaveTextContent('Altorių šešėly')
  expect(second).toHaveTextContent('ABCD-2345-EFGH-6789')
  // The QR holds the bare code, the form the scanner accepts.
  expect(
    screen.getByRole('img', { name: 'QR kodas K7QX2ABC3DEF4GHJ' }),
  ).toBeInTheDocument()
})

test('prints only the chosen copies when the copies list asks for them', async () => {
  renderPage('/books/7/labels?copy=2&copy=4')

  await screen.findByText('2 lipd.', { exact: false })
  const [first, second] = labels()
  expect(first).toHaveTextContent('ABCD-2345-EFGH-6789')
  expect(second).toHaveTextContent('SALT-2345-EFGH-6789')
})

test('without a branch choice, every branch gets labels', async () => {
  renderPage('/books/7/labels')

  await screen.findByText('3 lipd.', { exact: false })
  expect(labels()).toHaveLength(3)
})

test('opens the print dialog', async () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => {})
  renderPage('/books/7/labels?branch=2')

  fireEvent.click(await screen.findByRole('button', { name: 'Spausdinti' }))

  expect(print).toHaveBeenCalled()
  print.mockRestore()
})

test('a branch with nothing on the shelf has nothing to print', async () => {
  renderPage('/books/7/labels?branch=99')

  expect(
    await screen.findByText('Pasirinktuose padaliniuose nėra egzempliorių.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Spausdinti' })).toBeDisabled()
})

test('an unknown book is shown as not found', async () => {
  vi.mocked(getBookCopies).mockRejectedValue(new ApiError(404, 'Not Found'))
  renderPage('/books/999/labels')

  expect(
    await screen.findByRole('heading', { name: 'Knyga nerasta' }),
  ).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Atgal į knygą' })).toHaveAttribute(
    'href',
    '/books/999',
  )
})

test('shows why the copies could not be loaded', async () => {
  vi.mocked(getBookCopies).mockRejectedValue(
    new ApiError(500, 'Nepavyko įkelti egzempliorių.'),
  )
  renderPage('/books/7/labels')

  expect(
    await screen.findByText('Nepavyko įkelti egzempliorių.'),
  ).toBeInTheDocument()
})
