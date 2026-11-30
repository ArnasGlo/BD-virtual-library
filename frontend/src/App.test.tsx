import { MantineProvider } from '@mantine/core'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { getBooks } from './api/books.ts'
import { getBranches } from './api/branches.ts'
import { getCategories } from './api/categories.ts'
import { ApiError } from './api/client.ts'
import { getDashboard } from './api/dashboard.ts'
import { getMyLoans } from './api/loans.ts'
import { getMe } from './api/users.ts'
import App from './App.tsx'
import { setDevUser } from './auth/session.ts'
import { theme } from './theme.ts'

vi.mock('./api/users.ts')
vi.mock('./api/books.ts')
vi.mock('./api/categories.ts')
vi.mock('./api/branches.ts')
vi.mock('./api/dashboard.ts')
vi.mock('./api/loans.ts')

// The home page is a lazy chunk. Importing it up front keeps its first load (slow when the whole suite runs in
// parallel) out of the time findByRole waits for after sign-in.
beforeAll(async () => {
  await import('./pages/dashboard/DashboardPage.tsx')
})

beforeEach(() => {
  vi.mocked(getBooks).mockResolvedValue({
    items: [],
    page: 1,
    pageSize: 24,
    totalCount: 0,
  })
  vi.mocked(getCategories).mockResolvedValue([])
  vi.mocked(getBranches).mockResolvedValue([])
  vi.mocked(getDashboard).mockResolvedValue({
    borrowedCount: 0,
    dueSoonCount: 0,
    overdueCount: 0,
    readThisYear: 0,
    readLastYearToDate: 0,
    mostUrgentLoan: null,
    booksPerMonth: [],
    topCategories: [],
    library: null,
  })
  vi.mocked(getMyLoans).mockResolvedValue([])
})

afterEach(() => {
  setDevUser(null)
  vi.mocked(getMe).mockReset()
})

function renderApp() {
  render(
    <MantineProvider theme={theme}>
      <App />
    </MantineProvider>,
  )
}

test('shows the sign-in page when signed out', async () => {
  renderApp()

  expect(
    await screen.findByRole('button', { name: /Ieva Kazlauskaitė/ }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('img', { name: 'Vilniaus kolegija' }),
  ).toBeInTheDocument()
  expect(getMe).not.toHaveBeenCalled()
})

test('signing in as a dev user shows their name and role', async () => {
  vi.mocked(getMe).mockResolvedValue({
    id: '1',
    email: 'rasa.vaitkiene@example.com',
    displayName: 'Rasa Vaitkienė',
    role: 'Librarian',
  })
  renderApp()

  fireEvent.click(await screen.findByRole('button', { name: /Rasa Vaitkienė/ }))

  // The sign-in page also lists names and roles, so wait for the home page first.
  expect(
    await screen.findByRole('heading', { name: 'Pradžia' }),
  ).toBeInTheDocument()
  expect(screen.getByText('Rasa Vaitkienė')).toBeInTheDocument()
  expect(screen.getByText('rasa.vaitkiene@example.com')).toBeInTheDocument()
  expect(screen.getByText('Bibliotekininkas')).toBeInTheDocument()
})

test('signing out returns to the sign-in page', async () => {
  vi.mocked(getMe).mockResolvedValue({
    id: '1',
    email: 'ieva.kazlauskaite@example.com',
    displayName: 'Ieva Kazlauskaitė',
    role: 'Reader',
  })
  setDevUser('dev-student-1')
  renderApp()

  fireEvent.click(await screen.findByRole('button', { name: 'Atsijungti' }))

  expect(
    await screen.findByRole('button', { name: /Tomas Stankevičius/ }),
  ).toBeInTheDocument()
})

test('shows the error when the profile fails to load', async () => {
  vi.mocked(getMe).mockRejectedValue(
    new ApiError(500, 'Nepavyko įkelti profilio.'),
  )
  setDevUser('dev-student-1')
  renderApp()

  expect(
    await screen.findByText('Nepavyko įkelti profilio.'),
  ).toBeInTheDocument()
})
