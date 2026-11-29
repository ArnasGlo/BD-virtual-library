import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../api/client.ts'
import { getUsers, updateUserRole } from '../../api/users.ts'
import type { User } from '../../api/users.ts'
import { AuthContext } from '../../auth/useAuth.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import UsersTab from './UsersTab.tsx'

vi.mock('../../api/users.ts')

const me: User = {
  id: 'me',
  email: 'admin@viko.lt',
  displayName: 'Admina',
  role: 'Admin',
}
const reader: User = {
  id: 'r1',
  email: 'jonas@stud.viko.lt',
  displayName: 'Jonas',
  role: 'Reader',
}

beforeEach(() => {
  vi.mocked(getUsers).mockResolvedValue({
    items: [me, reader],
    page: 1,
    pageSize: 20,
    totalCount: 2,
  })
})

afterEach(() => {
  vi.resetAllMocks()
})

function renderTab() {
  renderWithRouter(
    <AuthContext.Provider value={{ user: me, signOut: vi.fn() }}>
      <UsersTab />
    </AuthContext.Provider>,
  )
}

async function pickRole(name: string, role: string) {
  const box = screen.getByRole('combobox', { name: `${name} rolė` })
  fireEvent.click(box)
  // Every row has its own dropdown, so look only in this one's list.
  await waitFor(() => expect(box.getAttribute('aria-controls')).toBeTruthy())
  const list = document.getElementById(box.getAttribute('aria-controls')!)!
  fireEvent.click(
    within(list).getByRole('option', { name: role, hidden: true }),
  )
}

test('changes a role in the row', async () => {
  vi.mocked(updateUserRole).mockResolvedValue(null)
  renderTab()
  await screen.findByText('Jonas')

  await pickRole('Jonas', 'Bibliotekininkas')

  await waitFor(() =>
    expect(updateUserRole).toHaveBeenCalledWith('r1', 'Librarian'),
  )
  expect(
    await screen.findByText('Jonas dabar: Bibliotekininkas.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Jonas rolė' })).toHaveValue(
    'Bibliotekininkas',
  )
})

test('your own role cannot be changed', async () => {
  renderTab()
  await screen.findByText('Jonas')

  expect(screen.getByRole('combobox', { name: 'Admina rolė' })).toBeDisabled()
})

test('shows why the role change was refused', async () => {
  vi.mocked(updateUserRole).mockRejectedValue(
    new ApiError(404, 'Naudotojas nerastas.'),
  )
  renderTab()
  await screen.findByText('Jonas')

  await pickRole('Jonas', 'Administratorius')

  expect(await screen.findByText('Naudotojas nerastas.')).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Jonas rolė' })).toHaveValue(
    'Skaitytojas',
  )
})

test('searches by name or email from the first page', async () => {
  renderTab()
  await screen.findByText('Jonas')

  fireEvent.change(
    screen.getByRole('textbox', { name: 'Ieškoti pagal vardą ar el. paštą' }),
    { target: { value: 'jonas' } },
  )

  await waitFor(() =>
    expect(getUsers).toHaveBeenLastCalledWith(
      'jonas',
      1,
      expect.any(AbortSignal),
    ),
  )
})
