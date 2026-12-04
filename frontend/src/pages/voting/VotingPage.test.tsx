import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../api/client.ts'
import { createSuggestion } from '../../api/suggestions.ts'
import {
  getCurrentRound,
  getWinners,
  vote,
  withdrawVote,
} from '../../api/voting.ts'
import type { VotingRound, VotingWinner } from '../../api/voting.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import VotingPage from './VotingPage.tsx'

vi.mock('../../api/voting.ts')
vi.mock('../../api/suggestions.ts')

const round: VotingRound = {
  month: '2026-11-01',
  isOpen: true,
  myVoteItemId: 2,
  items: [
    {
      id: 1,
      title: 'Project Hail Mary',
      author: 'Andy Weir',
      createdAt: '2026-11-02T10:00:00Z',
      votes: 3,
      coverUrl: '/api/wishlist/1/cover?v=9780593135204',
    },
    {
      id: 2,
      title: 'Petro imperatorė',
      author: 'Kristina Sabaliauskaitė',
      createdAt: '2026-11-05T10:00:00Z',
      votes: 1,
      coverUrl: null,
    },
  ],
}

const winners: VotingWinner[] = [
  {
    month: '2026-10-01',
    itemId: 7,
    title: 'Atomic Habits',
    author: 'James Clear',
    status: 'InLibrary',
    bookId: 42,
    coverUrl: null,
  },
  {
    month: '2026-09-01',
    itemId: 6,
    title: 'Klara and the Sun',
    author: 'Kazuo Ishiguro',
    status: 'Ordered',
    bookId: null,
    coverUrl: null,
  },
]

beforeEach(() => {
  vi.mocked(getCurrentRound).mockResolvedValue(round)
  vi.mocked(getWinners).mockResolvedValue(winners)
  vi.mocked(vote).mockResolvedValue(null)
  vi.mocked(withdrawVote).mockResolvedValue(null)
})

afterEach(() => {
  vi.resetAllMocks()
})

function card(title: string) {
  return screen.getByRole('article', { name: title })
}

// The 👍 chip on a card; its name says what a click does.
function chip(title: string) {
  return within(card(title)).getByRole('button', {
    name: /^(Balsuoti už|Atšaukti balsą už)/,
  })
}

test('shows the round, the rules, the votes and which book has my vote', async () => {
  renderWithRouter(<VotingPage />)

  expect(
    await screen.findByRole('heading', {
      name: 'Balsavimas: 2026 m. lapkritis',
    }),
  ).toBeInTheDocument()
  expect(screen.getByText('1 balsas')).toBeInTheDocument()
  expect(screen.getByText('Iki 2026-11-30')).toBeInTheDocument()
  expect(
    screen.getByText('Lygiosios: laimi anksčiau pasiūlyta'),
  ).toBeInTheDocument()
  expect(card('Project Hail Mary')).toHaveTextContent('Pasiūlyta 2026-11-02')
  expect(chip('Project Hail Mary')).toHaveAccessibleName(
    'Balsuoti už „Project Hail Mary“, balsų: 3',
  )
  expect(chip('Project Hail Mary')).toHaveAttribute('aria-pressed', 'false')
  expect(chip('Petro imperatorė')).toHaveAccessibleName(
    'Atšaukti balsą už „Petro imperatorė“, balsų: 1',
  )
  expect(chip('Petro imperatorė')).toHaveAttribute('aria-pressed', 'true')
})

test('voting moves my vote and both counts', async () => {
  renderWithRouter(<VotingPage />)
  await screen.findByText('Project Hail Mary')

  fireEvent.click(chip('Project Hail Mary'))

  await waitFor(() =>
    expect(chip('Project Hail Mary')).toHaveAttribute('aria-pressed', 'true'),
  )
  expect(vote).toHaveBeenCalledWith(1)
  expect(withdrawVote).not.toHaveBeenCalled()
  expect(chip('Project Hail Mary')).toHaveTextContent('4')
  expect(chip('Petro imperatorė')).toHaveAttribute('aria-pressed', 'false')
  expect(chip('Petro imperatorė')).toHaveTextContent('0')
})

test('clicking my own vote withdraws it and lets me vote for that book again', async () => {
  renderWithRouter(<VotingPage />)
  await screen.findByText('Petro imperatorė')

  fireEvent.click(chip('Petro imperatorė'))

  await waitFor(() =>
    expect(chip('Petro imperatorė')).toHaveAccessibleName(
      'Balsuoti už „Petro imperatorė“, balsų: 0',
    ),
  )
  expect(withdrawVote).toHaveBeenCalled()
  expect(vote).not.toHaveBeenCalled()
  expect(chip('Petro imperatorė')).toHaveAttribute('aria-pressed', 'false')
  expect(chip('Project Hail Mary')).toHaveAttribute('aria-pressed', 'false')
})

test('a refused vote shows why and loads the round again', async () => {
  vi.mocked(vote).mockRejectedValue(
    new ApiError(409, 'Balsavimas šiam mėnesiui baigtas, rezultatai netrukus.'),
  )
  renderWithRouter(<VotingPage />)
  await screen.findByText('Project Hail Mary')

  fireEvent.click(chip('Project Hail Mary'))

  expect(await screen.findByText('Nepavyko balsuoti')).toBeInTheDocument()
  await waitFor(() => expect(getCurrentRound).toHaveBeenCalledTimes(2))
})

test('after month end, before the round is closed, voting is off', async () => {
  vi.mocked(getCurrentRound).mockResolvedValue({ ...round, isOpen: false })
  renderWithRouter(<VotingPage />)

  expect(
    await screen.findByText(
      'Balsavimas šiam mėnesiui baigtas, rezultatai netrukus.',
    ),
  ).toBeInTheDocument()
  expect(chip('Project Hail Mary')).toBeDisabled()
  expect(chip('Petro imperatorė')).toBeDisabled()
  // The counts stay visible.
  expect(chip('Project Hail Mary')).toHaveTextContent('3')
})

test('lists past winners with their status and a catalog link once in the library', async () => {
  renderWithRouter(<VotingPage />)

  await screen.findByText('Atomic Habits')
  const inLibrary = card('Atomic Habits')
  expect(inLibrary).toHaveTextContent('2026 m. spalis')
  expect(inLibrary).toHaveTextContent('Bibliotekoje')
  expect(
    within(inLibrary).getByRole('link', { name: 'Žiūrėti kataloge' }),
  ).toHaveAttribute('href', '/books/42')
  expect(card('Klara and the Sun')).toHaveTextContent('Užsakyta')
  expect(
    within(card('Klara and the Sun')).queryByRole('link'),
  ).not.toBeInTheDocument()
})

test('with nothing to vote for, invites a suggestion', async () => {
  vi.mocked(getCurrentRound).mockResolvedValue({ ...round, items: [] })
  vi.mocked(getWinners).mockResolvedValue([])
  renderWithRouter(<VotingPage />)

  expect(
    await screen.findByText(/Šiuo metu balsuoti nėra už ką/),
  ).toBeInTheDocument()
  expect(
    screen.queryByText('Ankstesnių ratų laimėtojai'),
  ).not.toBeInTheDocument()
})

test('suggesting a book needs a title, sends the trimmed fields and thanks you', async () => {
  vi.mocked(createSuggestion).mockResolvedValue({
    id: 5,
    title: 'Baltaragio malūnas',
    author: 'Kazys Boruta',
    linkOrIsbn: null,
    note: null,
    status: 'New',
    createdAt: '2026-11-27T10:00:00Z',
    suggestedBy: 'Ieva',
  })
  renderWithRouter(<VotingPage />)

  fireEvent.click(
    await screen.findByRole('button', { name: 'Pasiūlyti knygą' }),
  )
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Pasiūlyti' }))
  expect(
    await within(dialog).findByText('Įveskite knygos pavadinimą.'),
  ).toBeInTheDocument()
  expect(createSuggestion).not.toHaveBeenCalled()

  fireEvent.change(within(dialog).getByLabelText(/Pavadinimas/), {
    target: { value: '  Baltaragio malūnas ' },
  })
  fireEvent.change(within(dialog).getByLabelText('Autorius'), {
    target: { value: 'Kazys Boruta' },
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Pasiūlyti' }))

  expect(
    await screen.findByText(/Ačiū! Pasiūlymą „Baltaragio malūnas“/),
  ).toBeInTheDocument()
  expect(createSuggestion).toHaveBeenCalledWith({
    title: 'Baltaragio malūnas',
    author: 'Kazys Boruta',
    linkOrIsbn: null,
    note: null,
  })
})
