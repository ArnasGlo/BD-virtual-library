import { fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../api/client.ts'
import { scanCopy } from '../../api/copies.ts'
import type { CopyScan } from '../../api/copies.ts'
import { borrow, returnCopy } from '../../api/loans.ts'
import type { Loan } from '../../api/loans.ts'
import { FakeScanner } from '../../test/fakeScanner.tsx'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import ScanPage from './ScanPage.tsx'

vi.mock('../../api/copies.ts')
vi.mock('../../api/loans.ts')
vi.mock('@yudiel/react-qr-scanner', () => ({ Scanner: FakeScanner }))

const code = 'K7QX2ABC3DEF4GHJ'
const branch = 'Elektronikos ir informatikos fakulteto biblioteka'

const copy: CopyScan = {
  bookId: 30,
  title: 'Clean Code',
  author: 'Robert C. Martin',
  coverUrl: 'https://example.com/clean-code.jpg',
  branchId: 4,
  branchNameLt: branch,
  branchNameEn: branch,
  state: 'Available',
  action: 'Borrow',
}

const loan: Loan = {
  id: 7,
  bookId: 30,
  title: 'Clean Code',
  coverUrl: 'https://example.com/clean-code.jpg',
  branchId: 4,
  branchNameLt: branch,
  branchNameEn: branch,
  borrowedAt: '2026-11-26T12:32:00Z',
  dueAt: '2026-12-26T12:32:00Z',
  extensionCount: 0,
  returnedAt: null,
  status: 'Active',
}

afterEach(() => {
  vi.resetAllMocks()
})

async function scan() {
  renderWithRouter(<ScanPage />)
  fireEvent.click(screen.getByRole('button', { name: 'Fake scan' }))
  await screen.findByText('Clean Code')
}

test('borrows a free copy and shows the due date with the time', async () => {
  vi.mocked(scanCopy).mockResolvedValue(copy)
  vi.mocked(borrow).mockResolvedValue(loan)
  await scan()

  expect(scanCopy).toHaveBeenCalledWith(code)
  expect(screen.getByText('Laisva')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Pasiskolinti' }))

  expect(await screen.findByText('Knyga pasiskolinta')).toBeInTheDocument()
  expect(borrow).toHaveBeenCalledWith(code)
  // Vilnius time: 12:32 UTC is 14:32 there.
  expect(
    screen.getByText('Grąžinkite iki 2026-12-26 14:32.'),
  ).toBeInTheDocument()
})

test('returns your copy and says which branch it goes back to', async () => {
  vi.mocked(scanCopy).mockResolvedValue({
    ...copy,
    state: 'Borrowed',
    action: 'Return',
  })
  vi.mocked(returnCopy).mockResolvedValue({
    ...loan,
    status: 'ReturnPending',
    returnedAt: '2026-11-28T08:00:00Z',
  })
  await scan()

  expect(screen.getByText(/Grąžinkite į/)).toHaveTextContent(branch)
  fireEvent.click(screen.getByRole('button', { name: 'Grąžinti' }))

  expect(await screen.findByText('Knyga grąžinta')).toBeInTheDocument()
  expect(returnCopy).toHaveBeenCalledWith(code)
  expect(
    screen.getByText(/Padėkite knygą į grąžinimo vietą/),
  ).toBeInTheDocument()
  expect(screen.getByText(/Grąžinkite į/)).toHaveTextContent(branch)
})

test('explains why a copy reserved for someone else has no action', async () => {
  vi.mocked(scanCopy).mockResolvedValue({
    ...copy,
    state: 'Reserved',
    action: 'None',
  })
  await scan()

  expect(
    screen.getByText('Šis egzempliorius rezervuotas kitam skaitytojui.'),
  ).toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Pasiskolinti' }),
  ).not.toBeInTheDocument()
})

test('after a 409 shows the message and the copy as it is now', async () => {
  vi.mocked(scanCopy)
    .mockResolvedValueOnce(copy)
    .mockResolvedValueOnce({ ...copy, state: 'Borrowed', action: 'None' })
  vi.mocked(borrow).mockRejectedValue(
    new ApiError(409, 'Šį egzempliorių ką tik paėmė kitas skaitytojas.'),
  )
  await scan()

  fireEvent.click(screen.getByRole('button', { name: 'Pasiskolinti' }))

  expect(
    await screen.findByText('Šį egzempliorių ką tik paėmė kitas skaitytojas.'),
  ).toBeInTheDocument()
  expect(
    await screen.findByText('Šis egzempliorius paskolintas kitam skaitytojui.'),
  ).toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Pasiskolinti' }),
  ).not.toBeInTheDocument()
})

test('shows an unknown code error and keeps the scanner open', async () => {
  vi.mocked(scanCopy).mockRejectedValue(
    new ApiError(
      404,
      'Egzempliorius su tokiu kodu nerastas. Patikrinkite kodą.',
    ),
  )
  renderWithRouter(<ScanPage />)

  fireEvent.click(screen.getByRole('button', { name: 'Fake scan' }))

  expect(
    await screen.findByText(
      'Egzempliorius su tokiu kodu nerastas. Patikrinkite kodą.',
    ),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Fake scan' })).toBeInTheDocument()
})
