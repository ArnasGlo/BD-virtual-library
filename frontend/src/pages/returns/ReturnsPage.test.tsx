import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../api/client.ts'
import {
  confirmReturn,
  getOverdueLoans,
  getPendingReturns,
  markLost,
} from '../../api/loans.ts'
import type { PendingReturn } from '../../api/loans.ts'
import { FakeScanner } from '../../test/fakeScanner.tsx'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import ReturnsPage from './ReturnsPage.tsx'

vi.mock('../../api/loans.ts')
vi.mock('@yudiel/react-qr-scanner', () => ({ Scanner: FakeScanner }))

// Returned 6 days ago: a mismatch.
const old: PendingReturn = {
  loanId: 1,
  code: 'ABCD2345EFGH6789',
  bookId: 10,
  title: 'Dune',
  readerName: 'Mantas Jonaitis',
  branchNameLt: 'Ekonomikos fakulteto biblioteka',
  branchNameEn: 'Ekonomikos fakulteto biblioteka',
  returnedAt: '2026-11-20T08:00:00Z',
  isMismatch: true,
}

// The code the fake scanner reads (k7qx-2abc-3def-4ghj, normalised).
const recent: PendingReturn = {
  loanId: 2,
  code: 'K7QX2ABC3DEF4GHJ',
  bookId: 11,
  title: 'Clean Code',
  readerName: 'Ieva Kazlauskaitė',
  branchNameLt: 'Elektronikos ir informatikos fakulteto biblioteka',
  branchNameEn: 'Elektronikos ir informatikos fakulteto biblioteka',
  returnedAt: '2026-11-26T08:00:00Z',
  isMismatch: false,
}

beforeEach(() => {
  vi.mocked(getPendingReturns).mockResolvedValue([old, recent])
  vi.mocked(getOverdueLoans).mockResolvedValue([])
})

afterEach(() => {
  vi.resetAllMocks()
})

function row(title: string) {
  return screen.getByRole('row', { name: new RegExp(title) })
}

test('lists pending returns; only a mismatch can be marked lost', async () => {
  renderWithRouter(<ReturnsPage />)

  await screen.findByText('Dune')
  const mismatch = row('Dune')
  expect(mismatch).toHaveTextContent('ABCD-2345-EFGH-6789')
  expect(mismatch).toHaveTextContent('Mantas Jonaitis')
  expect(mismatch).toHaveTextContent('Neatitikimas')
  expect(
    within(mismatch).getByRole('button', { name: 'Prarasta' }),
  ).toBeInTheDocument()

  const fresh = row('Clean Code')
  expect(fresh).not.toHaveTextContent('Neatitikimas')
  expect(
    within(fresh).queryByRole('button', { name: 'Prarasta' }),
  ).not.toBeInTheDocument()
})

test('confirms a return from the list and removes its row', async () => {
  vi.mocked(confirmReturn).mockResolvedValue(null)
  renderWithRouter(<ReturnsPage />)

  await screen.findByText('Dune')
  fireEvent.click(
    within(row('Clean Code')).getByRole('button', { name: 'Patvirtinti' }),
  )

  expect(
    await screen.findByText('Grąžinimas patvirtintas: „Clean Code“.'),
  ).toBeInTheDocument()
  expect(confirmReturn).toHaveBeenCalledWith('K7QX2ABC3DEF4GHJ')
  expect(screen.queryByRole('row', { name: /Clean Code/ })).toBeNull()
})

test('confirms a return by scanning the book', async () => {
  vi.mocked(confirmReturn).mockResolvedValue(null)
  renderWithRouter(<ReturnsPage />)

  await screen.findByText('Dune')
  fireEvent.click(
    screen.getByRole('button', { name: 'Skenuoti patvirtinimui' }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Fake scan' }))

  expect(
    await screen.findByText('Grąžinimas patvirtintas: „Clean Code“.'),
  ).toBeInTheDocument()
  expect(confirmReturn).toHaveBeenCalledWith('K7QX2ABC3DEF4GHJ')
})

test('after a 409 shows the message and reloads the list', async () => {
  vi.mocked(confirmReturn).mockRejectedValue(
    new ApiError(409, 'Šis egzempliorius nelaukia grąžinimo patvirtinimo.'),
  )
  renderWithRouter(<ReturnsPage />)

  await screen.findByText('Dune')
  fireEvent.click(
    within(row('Clean Code')).getByRole('button', { name: 'Patvirtinti' }),
  )

  expect(
    await screen.findByText(
      'Šis egzempliorius nelaukia grąžinimo patvirtinimo.',
    ),
  ).toBeInTheDocument()
  await vi.waitFor(() => expect(getPendingReturns).toHaveBeenCalledTimes(2))
})

test('marks a mismatch lost after confirming', async () => {
  vi.mocked(markLost).mockResolvedValue(null)
  renderWithRouter(<ReturnsPage />)

  await screen.findByText('Dune')
  fireEvent.click(within(row('Dune')).getByRole('button', { name: 'Prarasta' }))
  fireEvent.click(
    await screen.findByRole('button', { name: 'Pažymėti prarastu' }),
  )

  await vi.waitFor(() =>
    expect(screen.queryByRole('row', { name: /Dune/ })).toBeNull(),
  )
  expect(markLost).toHaveBeenCalledWith(1)
})
