import { fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { BranchCopies } from '../../api/books.ts'
import { ApiError } from '../../api/client.ts'
import { joinQueue, reserve } from '../../api/reservations.ts'
import type { MyLoan } from '../../api/loans.ts'
import type { QueueEntry, Reservation } from '../../api/reservations.ts'
import type { MyHolds } from '../../components/myHolds.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import HoldAction from './HoldAction.tsx'

vi.mock('../../api/reservations.ts')

afterEach(() => {
  vi.mocked(reserve).mockReset()
  vi.mocked(joinQueue).mockReset()
})

const branch: BranchCopies = {
  branchId: 1,
  nameLt: 'Didlaukio g.',
  nameEn: 'Didlaukio St.',
  address: 'Didlaukio g. 49, Vilnius',
  freeCopies: 1,
  totalCopies: 2,
}

const reservation: Reservation = {
  id: 10,
  bookId: 7,
  title: 'Altorių šešėly',
  coverUrl: 'https://example.com/cover.jpg',
  branchId: 1,
  branchNameLt: 'Didlaukio g.',
  branchNameEn: 'Didlaukio g.',
  expiresAt: '2026-11-26T00:00:00+02:00',
  copyCodeTail: 'K7QX',
}

const entry: QueueEntry = {
  id: 20,
  bookId: 7,
  title: 'Altorių šešėly',
  coverUrl: 'https://example.com/cover.jpg',
  branchId: 1,
  branchNameLt: 'Didlaukio g.',
  branchNameEn: 'Didlaukio g.',
  position: 2,
}

const loan: MyLoan = {
  id: 40,
  bookId: 7,
  title: 'Altorių šešėly',
  coverUrl: 'https://example.com/cover.jpg',
  branchId: 1,
  branchNameLt: 'Didlaukio g.',
  branchNameEn: 'Didlaukio g.',
  dueAt: '2026-12-26T12:30:00Z',
  status: 'Active',
  isOverdue: false,
  extensionsLeft: 2,
  canExtend: true,
}

const nothingHeld: MyHolds = { loans: [], reservations: [], queue: [] }

function renderAction(props: Partial<Parameters<typeof HoldAction>[0]> = {}) {
  const handlers = {
    onReserved: vi.fn(),
    onQueued: vi.fn(),
    onRefused: vi.fn(),
  }
  renderWithRouter(
    <HoldAction
      bookId={7}
      branch={branch}
      mine={nothingHeld}
      mineError={undefined}
      {...handlers}
      {...props}
    />,
  )
  return handlers
}

test('reserves at the chosen branch when it has a free copy', async () => {
  vi.mocked(reserve).mockResolvedValue(reservation)
  const { onReserved } = renderAction()

  fireEvent.click(screen.getByRole('button', { name: 'Rezervuoti' }))

  await vi.waitFor(() => expect(onReserved).toHaveBeenCalledWith(reservation))
  expect(reserve).toHaveBeenCalledWith(7, 1)
})

test('joins the queue when the branch has no free copy', async () => {
  vi.mocked(joinQueue).mockResolvedValue(entry)
  const { onQueued } = renderAction({ branch: { ...branch, freeCopies: 0 } })

  fireEvent.click(screen.getByRole('button', { name: 'Stoti į eilę' }))

  await vi.waitFor(() => expect(onQueued).toHaveBeenCalledWith(entry))
  expect(joinQueue).toHaveBeenCalledWith(7, 1)
})

test('shows why the backend refused and asks the page to reload', async () => {
  vi.mocked(reserve).mockRejectedValue(
    new ApiError(409, 'Pasiekėte didžiausią leidžiamą knygų skaičių.'),
  )
  const { onRefused } = renderAction()

  fireEvent.click(screen.getByRole('button', { name: 'Rezervuoti' }))

  expect(
    await screen.findByText('Pasiekėte didžiausią leidžiamą knygų skaičių.'),
  ).toBeInTheDocument()
  expect(onRefused).toHaveBeenCalled()
})

test('does not reload after a network error', async () => {
  vi.mocked(reserve).mockRejectedValue(new Error('Nepavyko rezervuoti.'))
  const { onRefused } = renderAction()

  fireEvent.click(screen.getByRole('button', { name: 'Rezervuoti' }))

  expect(await screen.findByText('Nepavyko rezervuoti.')).toBeInTheDocument()
  expect(onRefused).not.toHaveBeenCalled()
})

test('shows your reservation of this title instead of the button', () => {
  renderAction({ mine: { ...nothingHeld, reservations: [reservation] } })

  expect(
    screen.getByText('Didlaukio g., atsiimkite iki 2026-11-25 imtinai.'),
  ).toBeInTheDocument()
  // Only the reserved copy can be borrowed, so the reader is told which label to look for.
  expect(screen.getByText('K7QX')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Mano knygos' })).toHaveAttribute(
    'href',
    '/my-books',
  )
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

test('shows your queue place for this title instead of the button', () => {
  renderAction({ mine: { ...nothingHeld, queue: [entry] } })

  expect(screen.getByText('Didlaukio g., vieta eilėje: 2.')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

test('shows your loan of this title instead of the button', () => {
  renderAction({ mine: { ...nothingHeld, loans: [loan] } })

  expect(screen.getByText('Knyga paskolinta')).toBeInTheDocument()
  expect(
    screen.getByText('Didlaukio g., grąžinkite iki 2026-12-26 14:30.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Mano knygos' })).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

test('warns when your loan of this title is overdue', () => {
  renderAction({
    mine: { ...nothingHeld, loans: [{ ...loan, isOverdue: true }] },
  })

  expect(screen.getByText('Vėluojate grąžinti knygą')).toBeInTheDocument()
})

test('a returned loan waiting for the librarian does not block reserving again', () => {
  renderAction({
    mine: { ...nothingHeld, loans: [{ ...loan, status: 'ReturnPending' }] },
  })

  expect(screen.getByRole('button', { name: 'Rezervuoti' })).toBeEnabled()
})

test('waits for your holds before allowing a click', () => {
  renderAction({ mine: undefined })

  expect(screen.getByRole('button', { name: 'Rezervuoti' })).toBeDisabled()
})

test('says when your holds could not be loaded', () => {
  renderAction({ mine: undefined, mineError: new Error('Tinklo klaida') })

  expect(screen.getByText('Tinklo klaida')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
