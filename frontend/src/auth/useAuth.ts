import { createContext, useContext } from 'react'
import type { User } from '../api/users.ts'

type AuthContextValue = {
  user: User
  signOut: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

// Only used below AuthProvider, which renders its children only for a signed-in user.
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider.')
  }
  return value
}
