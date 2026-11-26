import { fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { BranchCopies } from '../../api/books.ts'
import { ApiError } from '../../api/client.ts'
import { joinQueue, reserve } from '../../api/reservations.ts'
import type {
  MyReservations,
  QueueEntry,
  Reservation,
} from '../../api/reservations.ts'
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
  position: 2,
}

const nothingHeld: MyReservations = { reservations: [], queue: [] }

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
  renderAction({ mine: { reservations: [reservation], queue: [] } })

  expect(
    screen.getByText('Didlaukio g., atsiimkite iki 2026-11-25 imtinai.'),
  ).toBeInTheDocument()
  // Only the reserved copy can be borrowed, so the student is told which label to look for.
  expect(screen.getByText('K7QX')).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Mano rezervacijos' }),
  ).toHaveAttribute('href', '/reservations')
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

test('shows your queue place for this title instead of the button', () => {
  renderAction({ mine: { reservations: [], queue: [entry] } })

  expect(screen.getByText('Didlaukio g., vieta eilėje: 2.')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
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
