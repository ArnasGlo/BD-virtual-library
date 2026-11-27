import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import type { UserRole } from '../api/users.ts'
import { useAuth } from './useAuth.ts'

type RequireRoleProps = {
  roles: UserRole[]
  children: ReactNode
}

// Sends anyone else to the catalog instead of showing a page whose data the backend refuses (403) anyway.
function RequireRole({ roles, children }: RequireRoleProps) {
  const { user } = useAuth()
  return roles.includes(user.role) ? children : <Navigate to="/" replace />
}

export default RequireRole
