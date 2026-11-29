import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { UserRole } from '../api/users.ts'
import { AuthContext } from '../auth/useAuth.ts'
import { renderWithRouter } from '../test/renderWithRouter.tsx'
import Sidebar from './Sidebar.tsx'

function renderAs(role: UserRole) {
  // Not on the catalog page, so the category submenu (which loads data) stays closed.
  renderWithRouter(
    <AuthContext.Provider
      value={{
        user: {
          id: '1',
          email: 'rasa@example.com',
          displayName: 'Rasa',
          role,
        },
        signOut: vi.fn(),
      }}
    >
      <Sidebar />
    </AuthContext.Provider>,
    '/scan',
  )
}

test('readers see their books and the scan page but not the staff pages', () => {
  renderAs('Reader')

  expect(screen.getByRole('link', { name: 'Mano knygos' })).toHaveAttribute(
    'href',
    '/my-books',
  )
  expect(screen.getByRole('link', { name: 'Skenuoti QR' })).toBeInTheDocument()
  expect(
    screen.queryByRole('link', { name: 'Grąžinimai' }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('link', { name: 'Administravimas' }),
  ).not.toBeInTheDocument()
})

test.each<UserRole>(['Librarian', 'Admin'])(
  '%s sees the returns and administration pages',
  (role) => {
    renderAs(role)

    expect(screen.getByRole('link', { name: 'Grąžinimai' })).toHaveAttribute(
      'href',
      '/returns',
    )
    expect(
      screen.getByRole('link', { name: 'Administravimas' }),
    ).toHaveAttribute('href', '/admin')
  },
)
