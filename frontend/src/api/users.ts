import { apiFetch } from './client.ts'
import type { PagedResult } from './client.ts'

// Mirrors UserRole in the backend.
export type UserRole = 'Reader' | 'Librarian' | 'Admin'

// Mirrors UserDto in the backend.
export type User = {
  id: string
  email: string
  displayName: string
  role: UserRole
}

export function getMe(signal?: AbortSignal) {
  return apiFetch<User>('/api/me', { signal }, 'api.getMe')
}

// Admin only.
export function getUsers(search: string, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ page: String(page), pageSize: '20' })
  if (search) {
    params.set('search', search)
  }
  return apiFetch<PagedResult<User>>(
    `/api/users?${params}`,
    { signal },
    'api.getUsers',
  )
}

export function updateUserRole(id: string, role: UserRole) {
  return apiFetch<null>(
    `/api/users/${id}/role`,
    { method: 'PUT', body: JSON.stringify({ role }) },
    'api.updateUserRole',
  )
}
