import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { WishlistItem } from '../../api/adminWishlist.ts'
import { ApiError } from '../../api/client.ts'
import {
  addSuggestionToWishlist,
  dismissSuggestion,
  getAllSuggestions,
} from '../../api/suggestions.ts'
import type { Suggestion } from '../../api/suggestions.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import SuggestionsTab from './SuggestionsTab.tsx'

vi.mock('../../api/suggestions.ts')
vi.mock('../../api/adminBooks.ts')

const withIsbn: Suggestion = {
  id: 1,
  title: 'Petro imperatorė',
  author: 'Kristina Sabaliauskaitė',
  linkOrIsbn: '978-609-466-209-7',
  note: 'Lietuvių klasika.',
  status: 'New',
  createdAt: '2026-11-20T10:00:00Z',
  suggestedBy: 'Ieva Kazlauskaitė',
}
const withLink: Suggestion = {
  id: 2,
  title: 'Klara and the Sun',
  author: null,
  linkOrIsbn: 'https://example.com/klara',
  note: null,
  status: 'New',
  createdAt: '2026-11-22T10:00:00Z',
  suggestedBy: 'Mantas Jonaitis',
}
const dismissed: Suggestion = {
  id: 3,
  title: 'Haris Poteris',
  author: 'J. K. Rowling',
  linkOrIsbn: null,
  note: null,
  status: 'Dismissed',
  createdAt: '2026-11-01T10:00:00Z',
  suggestedBy: 'Lukas Petrauskas',
}

beforeEach(() => {
  vi.mocked(getAllSuggestions).mockResolvedValue([
    withIsbn,
    withLink,
    dismissed,
  ])
})

afterEach(() => {
  vi.resetAllMocks()
})

function row(title: string) {
  return screen.getByRole('row', { name: new RegExp(title) })
}

test('lists suggestions; only new ones can be reviewed', async () => {
  renderWithRouter(<SuggestionsTab />)
  await screen.findByText('Petro imperatorė')

  const fresh = row('Petro imperatorė')
  expect(fresh).toHaveTextContent('Ieva Kazlauskaitė')
  expect(fresh).toHaveTextContent('„Lietuvių klasika.“')
  expect(
    within(fresh).getByRole('button', { name: 'Įtraukti į balsavimą' }),
  ).toBeInTheDocument()
  expect(
    within(row('Klara and the Sun')).getByRole('link', {
      name: 'https://example.com/klara',
    }),
  ).toHaveAttribute('rel', 'noopener noreferrer')

  const reviewed = row('Haris Poteris')
  expect(reviewed).toHaveTextContent('Atmestas')
  expect(within(reviewed).queryByRole('button')).not.toBeInTheDocument()
})

test('adds a suggestion to the wishlist from a pre-filled form', async () => {
  vi.mocked(addSuggestionToWishlist).mockResolvedValue({
    id: 9,
    title: 'Petro imperatorė',
  } as WishlistItem)
  renderWithRouter(<SuggestionsTab />)
  await screen.findByText('Petro imperatorė')

  fireEvent.click(
    within(row('Petro imperatorė')).getByRole('button', {
      name: 'Įtraukti į balsavimą',
    }),
  )
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByLabelText(/Pavadinimas/)).toHaveValue(
    'Petro imperatorė',
  )
  expect(within(dialog).getByLabelText('ISBN')).toHaveValue('9786094662097')
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Įtraukti į balsavimą' }),
  )

  expect(
    await screen.findByText('„Petro imperatorė“ įtraukta į balsavimą.'),
  ).toBeInTheDocument()
  expect(addSuggestionToWishlist).toHaveBeenCalledWith(1, {
    title: 'Petro imperatorė',
    author: 'Kristina Sabaliauskaitė',
    isbn: '9786094662097',
    note: 'Lietuvių klasika.',
  })
  expect(row('Petro imperatorė')).toHaveTextContent('Įtrauktas į sąrašą')
  expect(
    within(row('Petro imperatorė')).queryByRole('button'),
  ).not.toBeInTheDocument()
})

test('a link is not put into the ISBN field, and the author must be typed', async () => {
  renderWithRouter(<SuggestionsTab />)
  await screen.findByText('Petro imperatorė')

  fireEvent.click(
    within(row('Klara and the Sun')).getByRole('button', {
      name: 'Įtraukti į balsavimą',
    }),
  )
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByLabelText('ISBN')).toHaveValue('')
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Įtraukti į balsavimą' }),
  )

  expect(
    await within(dialog).findByText('Įveskite autorių.'),
  ).toBeInTheDocument()
  expect(addSuggestionToWishlist).not.toHaveBeenCalled()
})

test('when another librarian reviewed it first, shows why and reloads', async () => {
  vi.mocked(addSuggestionToWishlist).mockRejectedValue(
    new ApiError(409, 'Šis pasiūlymas jau peržiūrėtas.'),
  )
  renderWithRouter(<SuggestionsTab />)
  await screen.findByText('Petro imperatorė')

  fireEvent.click(
    within(row('Petro imperatorė')).getByRole('button', {
      name: 'Įtraukti į balsavimą',
    }),
  )
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Įtraukti į balsavimą' }),
  )

  expect(
    await within(dialog).findByText('Šis pasiūlymas jau peržiūrėtas.'),
  ).toBeInTheDocument()
  await vi.waitFor(() => expect(getAllSuggestions).toHaveBeenCalledTimes(2))
})

test('dismisses a suggestion after confirming', async () => {
  vi.mocked(dismissSuggestion).mockResolvedValue(null)
  renderWithRouter(<SuggestionsTab />)
  await screen.findByText('Petro imperatorė')

  fireEvent.click(
    within(row('Klara and the Sun')).getByRole('button', { name: 'Atmesti' }),
  )
  const dialog = await screen.findByRole('dialog', {
    name: 'Atmesti pasiūlymą?',
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Atmesti' }))

  await vi.waitFor(() =>
    expect(row('Klara and the Sun')).toHaveTextContent('Atmestas'),
  )
  expect(dismissSuggestion).toHaveBeenCalledWith(2)
})
