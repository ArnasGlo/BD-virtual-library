import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { lookupIsbn } from '../../api/adminBooks.ts'
import {
  changeWishlistStatus,
  createWishlistItem,
  deleteWishlistItem,
  getWishlist,
  updateWishlistItem,
} from '../../api/adminWishlist.ts'
import type { WishlistItem } from '../../api/adminWishlist.ts'
import { getBooks } from '../../api/books.ts'
import { ApiError } from '../../api/client.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import WishlistTab from './WishlistTab.tsx'

vi.mock('../../api/adminWishlist.ts')
vi.mock('../../api/adminBooks.ts')
vi.mock('../../api/books.ts')

const base: Omit<WishlistItem, 'id' | 'title' | 'status'> = {
  author: 'Autorius',
  isbn: null,
  note: null,
  createdAt: '2026-11-10T10:00:00Z',
  coverUrl: null,
  votes: 0,
  canDelete: false,
  bookId: null,
  bookTitle: null,
}

// A new item nobody voted for (deletable), one with votes, a winner, an ordered one and one already in the library.
const fresh: WishlistItem = {
  ...base,
  id: 1,
  title: 'Klara and the Sun',
  status: 'Proposed',
  canDelete: true,
}
const voted: WishlistItem = {
  ...base,
  id: 2,
  title: 'Project Hail Mary',
  status: 'Proposed',
  votes: 4,
}
const won: WishlistItem = { ...base, id: 3, title: 'Dune', status: 'Won' }
const ordered: WishlistItem = {
  ...base,
  id: 4,
  title: 'Atomic Habits',
  status: 'Ordered',
}
const arrived: WishlistItem = {
  ...base,
  id: 5,
  title: 'Sapiens',
  status: 'InLibrary',
  bookId: 42,
  bookTitle: 'Sapiens',
}

beforeEach(() => {
  vi.mocked(getWishlist).mockResolvedValue([
    fresh,
    voted,
    won,
    ordered,
    arrived,
  ])
})

afterEach(() => {
  vi.resetAllMocks()
})

function row(title: string) {
  return screen.getByRole('row', { name: new RegExp(title) })
}

function button(rowTitle: string, name: string) {
  return within(row(rowTitle)).queryByRole('button', { name })
}

test('each row offers only what its status allows', async () => {
  renderWithRouter(<WishlistTab />)
  await screen.findByText('Klara and the Sun')

  expect(button('Klara and the Sun', 'Ištrinti')).toBeInTheDocument()
  // Voted for once: it has history, so it can't be deleted.
  expect(button('Project Hail Mary', 'Ištrinti')).not.toBeInTheDocument()
  expect(row('Project Hail Mary')).toHaveTextContent('4')
  expect(button('Dune', 'Užsakyta')).toBeInTheDocument()
  expect(button('Dune', 'Bibliotekoje')).not.toBeInTheDocument()
  expect(button('Atomic Habits', 'Bibliotekoje')).toBeInTheDocument()
  expect(button('Atomic Habits', 'Užsakyta')).not.toBeInTheDocument()
  expect(
    within(row('Sapiens')).getByRole('link', { name: 'Žiūrėti kataloge' }),
  ).toHaveAttribute('href', '/books/42')
  expect(button('Sapiens', 'Užsakyta')).not.toBeInTheDocument()
  expect(button('Sapiens', 'Bibliotekoje')).not.toBeInTheDocument()
})

test('adds a book filled in from its ISBN', async () => {
  vi.mocked(lookupIsbn).mockResolvedValue({
    title: 'Tomorrow, and Tomorrow, and Tomorrow',
    author: 'Gabrielle Zevin',
    year: 2022,
    coverUrl: 'https://books.google.com/cover.jpg',
  })
  const created: WishlistItem = {
    ...fresh,
    id: 9,
    title: 'Tomorrow, and Tomorrow, and Tomorrow',
    author: 'Gabrielle Zevin',
    isbn: '9780593321201',
  }
  vi.mocked(createWishlistItem).mockResolvedValue(created)
  renderWithRouter(<WishlistTab />)
  await screen.findByText('Klara and the Sun')

  fireEvent.click(screen.getByRole('button', { name: 'Pridėti knygą' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('ISBN'), {
    target: { value: '978-0-593-32120-1' },
  })
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Užpildyti pagal ISBN' }),
  )

  expect(
    await within(dialog).findByDisplayValue(
      'Tomorrow, and Tomorrow, and Tomorrow',
    ),
  ).toBeInTheDocument()
  expect(lookupIsbn).toHaveBeenCalledWith('9780593321201')
  expect(within(dialog).getByLabelText(/Autorius/)).toHaveValue(
    'Gabrielle Zevin',
  )

  fireEvent.click(within(dialog).getByRole('button', { name: 'Pridėti knygą' }))

  expect(
    await screen.findByText(
      '„Tomorrow, and Tomorrow, and Tomorrow“ pridėta prie balsavimo.',
    ),
  ).toBeInTheDocument()
  expect(createWishlistItem).toHaveBeenCalledWith({
    title: 'Tomorrow, and Tomorrow, and Tomorrow',
    author: 'Gabrielle Zevin',
    isbn: '9780593321201',
    note: null,
  })
  expect(row('Tomorrow, and Tomorrow')).toBeInTheDocument()
})

test('a failed ISBN lookup explains why and leaves the form editable', async () => {
  vi.mocked(lookupIsbn).mockRejectedValue(
    new ApiError(404, 'Pagal šį ISBN Google Books knygos nerado.'),
  )
  renderWithRouter(<WishlistTab />)
  await screen.findByText('Klara and the Sun')

  fireEvent.click(screen.getByRole('button', { name: 'Pridėti knygą' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('ISBN'), {
    target: { value: '9780000000002' },
  })
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Užpildyti pagal ISBN' }),
  )

  expect(
    await within(dialog).findByText(
      'Pagal šį ISBN Google Books knygos nerado.',
    ),
  ).toBeInTheDocument()
  expect(within(dialog).getByLabelText(/Pavadinimas/)).toBeEnabled()
})

test('checks the form before saving', async () => {
  renderWithRouter(<WishlistTab />)
  await screen.findByText('Klara and the Sun')

  fireEvent.click(screen.getByRole('button', { name: 'Pridėti knygą' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('ISBN'), {
    target: { value: '12345' },
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Pridėti knygą' }))

  expect(
    await within(dialog).findByText(
      'ISBN turi būti 10 arba 13 skaitmenų (brūkšneliai nesvarbūs).',
    ),
  ).toBeInTheDocument()
  expect(within(dialog).getByText('Įveskite pavadinimą.')).toBeInTheDocument()
  expect(within(dialog).getByText('Įveskite autorių.')).toBeInTheDocument()
  expect(createWishlistItem).not.toHaveBeenCalled()
})

test('edits an item and shows the saved version', async () => {
  vi.mocked(updateWishlistItem).mockResolvedValue({
    ...voted,
    author: 'Andy Weir',
  })
  renderWithRouter(<WishlistTab />)
  await screen.findByText('Klara and the Sun')

  fireEvent.click(button('Project Hail Mary', 'Redaguoti')!)
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByLabelText(/Pavadinimas/)).toHaveValue(
    'Project Hail Mary',
  )
  fireEvent.change(within(dialog).getByLabelText(/Autorius/), {
    target: { value: 'Andy Weir' },
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Išsaugoti' }))

  expect(
    await screen.findByText('„Project Hail Mary“ išsaugota.'),
  ).toBeInTheDocument()
  expect(updateWishlistItem).toHaveBeenCalledWith(2, {
    title: 'Project Hail Mary',
    author: 'Andy Weir',
    isbn: null,
    note: null,
  })
  expect(row('Project Hail Mary')).toHaveTextContent('Andy Weir')
})

test('deletes after confirming, then reloads the list', async () => {
  vi.mocked(deleteWishlistItem).mockResolvedValue(null)
  renderWithRouter(<WishlistTab />)
  await screen.findByText('Klara and the Sun')

  fireEvent.click(button('Klara and the Sun', 'Ištrinti')!)
  const dialog = await screen.findByRole('dialog', { name: 'Ištrinti knygą?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ištrinti' }))

  await vi.waitFor(() => expect(getWishlist).toHaveBeenCalledTimes(2))
  expect(deleteWishlistItem).toHaveBeenCalledWith(1)
})

test('marks a winner ordered after confirming', async () => {
  vi.mocked(changeWishlistStatus).mockResolvedValue(null)
  renderWithRouter(<WishlistTab />)
  await screen.findByText('Klara and the Sun')

  fireEvent.click(button('Dune', 'Užsakyta')!)
  const dialog = await screen.findByRole('dialog', {
    name: 'Pažymėti užsakyta?',
  })
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Pažymėti užsakyta' }),
  )

  await vi.waitFor(() => expect(getWishlist).toHaveBeenCalledTimes(2))
  expect(changeWishlistStatus).toHaveBeenCalledWith(3, 'Ordered')
})

test('a refused status change shows the message and reloads', async () => {
  vi.mocked(changeWishlistStatus).mockRejectedValue(
    new ApiError(409, 'Šios būsenos nustatyti negalima.'),
  )
  renderWithRouter(<WishlistTab />)
  await screen.findByText('Klara and the Sun')

  fireEvent.click(button('Dune', 'Užsakyta')!)
  const dialog = await screen.findByRole('dialog', {
    name: 'Pažymėti užsakyta?',
  })
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Pažymėti užsakyta' }),
  )

  expect(
    await within(dialog).findByText('Šios būsenos nustatyti negalima.'),
  ).toBeInTheDocument()
  await vi.waitFor(() => expect(getWishlist).toHaveBeenCalledTimes(2))
})

test('marks an ordered book in the library with the catalog book picked', async () => {
  vi.mocked(getBooks).mockResolvedValue({
    items: [
      {
        id: 77,
        title: 'Atomic Habits',
        author: 'James Clear',
        coverUrl: '',
        language: 'En',
        categoryId: 1,
        freeCopies: 2,
      },
    ],
    page: 1,
    pageSize: 10,
    totalCount: 1,
  })
  vi.mocked(changeWishlistStatus).mockResolvedValue(null)
  renderWithRouter(<WishlistTab />)
  await screen.findByText('Klara and the Sun')

  fireEvent.click(button('Atomic Habits', 'Bibliotekoje')!)
  const dialog = await screen.findByRole('dialog', {
    name: 'Knyga jau bibliotekoje',
  })
  const confirm = within(dialog).getByRole('button', {
    name: 'Pažymėti „Bibliotekoje“',
  })
  expect(confirm).toBeDisabled()
  // The search starts from the item's title.
  expect(within(dialog).getByLabelText('Ieškoti kataloge')).toHaveValue(
    'Atomic Habits',
  )

  fireEvent.click(
    await within(dialog).findByLabelText('Atomic Habits – James Clear'),
  )
  fireEvent.click(confirm)

  await vi.waitFor(() =>
    expect(changeWishlistStatus).toHaveBeenCalledWith(4, 'InLibrary', 77),
  )
  await vi.waitFor(() => expect(getWishlist).toHaveBeenCalledTimes(2))
  expect(getBooks).toHaveBeenCalledWith(
    { search: 'Atomic Habits', pageSize: 10 },
    expect.anything(),
  )
})
