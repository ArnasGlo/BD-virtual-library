import { apiFetch } from './client.ts'

// Mirrors UserRole in the backend.
export type UserRole = 'Student' | 'Librarian' | 'Admin'

// Mirrors UserDto in the backend.
export type User = {
  id: string
  email: string
  displayName: string
  role: UserRole
}

export function getMe(signal?: AbortSignal) {
  return apiFetch<User>('/api/me', { signal }, 'Nepavyko įkelti profilio.')
}
