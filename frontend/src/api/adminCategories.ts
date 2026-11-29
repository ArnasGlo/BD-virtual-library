import { apiFetch } from './client.ts'

// Mirrors AdminCategoryDto in the backend. Only a category with no books can be deleted.
export type AdminCategory = {
  id: number
  nameLt: string
  nameEn: string
  bookCount: number
}

// Mirrors SaveCategoryRequest in the backend.
export type CategoryInput = {
  nameLt: string
  nameEn: string
}

export function getAdminCategories(signal?: AbortSignal) {
  return apiFetch<AdminCategory[]>(
    '/api/admin/categories',
    { signal },
    'Nepavyko įkelti kategorijų.',
  )
}

export function createCategory(category: CategoryInput) {
  return apiFetch<AdminCategory>(
    '/api/admin/categories',
    { method: 'POST', body: JSON.stringify(category) },
    'Nepavyko išsaugoti kategorijos.',
  )
}

export function updateCategory(id: number, category: CategoryInput) {
  return apiFetch<AdminCategory>(
    `/api/admin/categories/${id}`,
    { method: 'PUT', body: JSON.stringify(category) },
    'Nepavyko išsaugoti kategorijos.',
  )
}

export function deleteCategory(id: number) {
  return apiFetch<null>(
    `/api/admin/categories/${id}`,
    { method: 'DELETE' },
    'Nepavyko ištrinti kategorijos.',
  )
}
