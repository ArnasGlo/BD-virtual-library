import { apiFetch } from './client.ts'

// Mirrors CategoryDto in the backend.
export type Category = {
  id: number
  nameLt: string
  nameEn: string
}

export function getCategories(signal?: AbortSignal) {
  return apiFetch<Category[]>(
    '/api/categories',
    { signal },
    'Nepavyko įkelti kategorijų.',
  )
}
