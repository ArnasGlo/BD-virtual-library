import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { getDashboard } from '../../api/dashboard.ts'
import type { Dashboard } from '../../api/dashboard.ts'
import { getMyLoans } from '../../api/loans.ts'
import type { MyLoan } from '../../api/loans.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import DashboardPage from './DashboardPage.tsx'

vi.mock('../../api/dashboard.ts')
vi.mock('../../api/loans.ts')

const months = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, '0')}-01`,
  count: 0,
}))

const empty: Dashboard = {
  borrowedCount: 0,
  dueSoonCount: 0,
  overdueCount: 0,
  readThisYear: 0,
  readLastYearToDate: 0,
  mostUrgentLoan: null,
  booksPerMonth: months,
  topCategories: [],
  library: null,
}

const loan: MyLoan = {
  id: 40,
  bookId: 12,
  title: 'Metai',
  coverUrl: 'https://example.com/metai.jpg',
  branchId: 1,
  branchNameLt: 'Didlaukio g.',
  branchNameEn: 'Didlaukio g.',
  dueAt: '2026-12-26T12:30:00Z',
  status: 'Active',
  isOverdue: false,
  extensionsLeft: 2,
  canExtend: true,
}

beforeEach(() => {
  vi.mocked(getDashboard).mockReset()
  vi.mocked(getMyLoans).mockResolvedValue([])
})

function tile(label: string) {
  return screen.getByText(label).parentElement!
}

test('shows the reader’s counts and the change against last year', async () => {
  vi.mocked(getDashboard).mockResolvedValue({
    ...empty,
    borrowedCount: 3,
    dueSoonCount: 1,
    readThisYear: 7,
    readLastYearToDate: 9,
  })

  renderWithRouter(<DashboardPage />)

  expect(await screen.findByText('Paimta dabar')).toBeInTheDocument()
  expect(within(tile('Paimta dabar')).getByText('3')).toBeInTheDocument()
  expect(within(tile('Grąžinti per 3 d.')).getByText('1')).toBeInTheDocument()
  expect(
    within(tile('Perskaityta šiais metais')).getByText(
      '−2, palyginti su pernai tuo metu',
    ),
  ).toBeInTheDocument()
})

test('an overdue loan shows a red banner with how late it is', async () => {
  vi.mocked(getDashboard).mockResolvedValue({
    ...empty,
    borrowedCount: 2,
    overdueCount: 2,
    mostUrgentLoan: {
      bookId: 12,
      title: 'Metai',
      dueAt: '2026-11-10T10:00:00Z',
      daysLeft: -4,
      isOverdue: true,
    },
  })

  renderWithRouter(<DashboardPage />)

  expect(await screen.findByText('Vėluojančių knygų: 2')).toBeInTheDocument()
  expect(screen.getByText(/„Metai“ vėluoja 4 d\./)).toBeInTheDocument()
})

test('a loan the backend counts as due soon shows a yellow banner, a later one none', async () => {
  const dueIn = (daysLeft: number): Dashboard => ({
    ...empty,
    borrowedCount: 1,
    dueSoonCount: daysLeft <= 3 ? 1 : 0,
    mostUrgentLoan: {
      bookId: 12,
      title: 'Metai',
      dueAt: '2026-11-18T10:00:00Z',
      daysLeft,
      isOverdue: false,
    },
  })
  vi.mocked(getDashboard).mockResolvedValue(dueIn(2))

  const { unmount } = renderWithRouter(<DashboardPage />)

  expect(
    await screen.findByText('„Metai“ reikia grąžinti po 2 d.'),
  ).toBeInTheDocument()
  unmount()

  vi.mocked(getDashboard).mockResolvedValue(dueIn(10))
  renderWithRouter(<DashboardPage />)

  expect(await screen.findByText('Paimta dabar')).toBeInTheDocument()
  expect(
    screen.queryByText('Artėja grąžinimo terminas'),
  ).not.toBeInTheDocument()
})

test('staff see the library row with links to Grąžinimai, readers do not', async () => {
  vi.mocked(getDashboard).mockResolvedValue({
    ...empty,
    library: {
      activeLoans: 40,
      overdue: 3,
      pendingReturns: 5,
      reservationsWaiting: 6,
    },
  })

  const { unmount } = renderWithRouter(<DashboardPage />)

  const library = await screen.findByRole('region', { name: 'Biblioteka' })
  expect(within(library).getByText('40')).toBeInTheDocument()
  expect(
    within(library).getByRole('link', { name: /Vėluoja grąžinti/ }),
  ).toHaveAttribute('href', '/returns')
  expect(
    within(library).getByRole('link', { name: /Laukia patvirtinimo/ }),
  ).toHaveAttribute('href', '/returns')
  unmount()

  vi.mocked(getDashboard).mockResolvedValue(empty)
  renderWithRouter(<DashboardPage />)

  expect(await screen.findByText('Paimta dabar')).toBeInTheDocument()
  expect(
    screen.queryByRole('region', { name: 'Biblioteka' }),
  ).not.toBeInTheDocument()
})

test('lists active loans only, and links to all my books', async () => {
  vi.mocked(getDashboard).mockResolvedValue(empty)
  vi.mocked(getMyLoans).mockResolvedValue([
    { ...loan, id: 41, bookId: 13, title: 'Anykščių šilelis', isOverdue: true },
    loan,
    {
      ...loan,
      id: 42,
      bookId: 14,
      title: 'Dievų miškas',
      status: 'ReturnPending',
    },
  ])

  renderWithRouter(<DashboardPage />)

  const card = await screen.findByRole('region', {
    name: 'Mano pasiskolintos knygos',
  })
  expect(
    await within(card).findByRole('link', { name: 'Anykščių šilelis' }),
  ).toHaveAttribute('href', '/books/13')
  expect(within(card).getByText('Vėluoja')).toBeInTheDocument()
  expect(within(card).getByRole('link', { name: 'Metai' })).toBeInTheDocument()
  expect(within(card).queryByText('Dievų miškas')).not.toBeInTheDocument()
  expect(
    within(card).getByRole('link', { name: 'Visos mano knygos' }),
  ).toHaveAttribute('href', '/my-books')
})

test('without any reading yet, says when the charts will appear', async () => {
  vi.mocked(getDashboard).mockResolvedValue(empty)

  renderWithRouter(<DashboardPage />)

  expect(
    await screen.findByText(/Skaitymo statistika atsiras/),
  ).toBeInTheDocument()
  expect(
    screen.queryByRole('region', { name: 'Perskaitytos knygos' }),
  ).not.toBeInTheDocument()
})

test('with reading history, shows both charts', async () => {
  vi.mocked(getDashboard).mockResolvedValue({
    ...empty,
    booksPerMonth: months.map((m, i) => ({ ...m, count: i % 3 })),
    topCategories: [{ nameLt: 'Istorija', nameEn: 'History', count: 4 }],
  })

  renderWithRouter(<DashboardPage />)

  expect(
    await screen.findByRole('region', { name: 'Perskaitytos knygos' }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('region', { name: 'Mėgstamiausios kategorijos' }),
  ).toBeInTheDocument()
})

test('a failed load can be retried', async () => {
  vi.mocked(getDashboard)
    .mockRejectedValueOnce(new Error('Serveris nepasiekiamas.'))
    .mockResolvedValueOnce(empty)

  renderWithRouter(<DashboardPage />)

  fireEvent.click(
    await screen.findByRole('button', { name: 'Bandyti dar kartą' }),
  )

  expect(await screen.findByText('Paimta dabar')).toBeInTheDocument()
  expect(getDashboard).toHaveBeenCalledTimes(2)
})
