import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { UserRole } from '../api/users.ts'
import { renderWithRouter } from '../test/renderWithRouter.tsx'
import RequireRole from './RequireRole.tsx'
import { staffRoles } from './roles.ts'
import { AuthContext } from './useAuth.ts'

function renderAs(role: UserRole) {
  renderWithRouter(
    <AuthContext.Provider
      value={{
        user: { id: '1', email: 'a@example.com', displayName: 'A', role },
        signOut: vi.fn(),
      }}
    >
      <RequireRole roles={staffRoles}>
        <p>Staff page</p>
      </RequireRole>
    </AuthContext.Provider>,
    '/returns',
  )
}

test('shows the page to staff', () => {
  renderAs('Librarian')

  expect(screen.getByText('Staff page')).toBeInTheDocument()
  expect(screen.getByTestId('location')).toHaveTextContent('/returns')
})

test('sends a student to the catalog', () => {
  renderAs('Student')

  expect(screen.queryByText('Staff page')).not.toBeInTheDocument()
  expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/)
})
