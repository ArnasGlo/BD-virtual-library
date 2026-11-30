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
    'api.getAdminCategories',
  )
}

export function createCategory(category: CategoryInput) {
  return apiFetch<AdminCategory>(
    '/api/admin/categories',
    { method: 'POST', body: JSON.stringify(category) },
    'api.createCategory',
  )
}

export function updateCategory(id: number, category: CategoryInput) {
  return apiFetch<AdminCategory>(
    `/api/admin/categories/${id}`,
    { method: 'PUT', body: JSON.stringify(category) },
    'api.updateCategory',
  )
}

export function deleteCategory(id: number) {
  return apiFetch<null>(
    `/api/admin/categories/${id}`,
    { method: 'DELETE' },
    'api.deleteCategory',
  )
}
