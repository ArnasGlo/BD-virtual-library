import type { Category } from './categories.ts'
import { apiFetch } from './client.ts'
import type { PagedResult } from './client.ts'

// Mirrors BookLanguage in the backend.
export type BookLanguage = 'Lt' | 'En' | 'Other'

// Mirrors BookSort in the backend.
export type BookSort = 'Title' | 'Author' | 'Newest'

// Mirrors BookQuery in the backend.
export type BookQuery = {
  search?: string
  categoryId?: number
  language?: BookLanguage
  branchId?: number
  availableOnly?: boolean
  sort?: BookSort
  page?: number
  pageSize?: number
}

// Mirrors BookListItemDto in the backend.
export type BookListItem = {
  id: number
  title: string
  author: string
  coverUrl: string
  language: BookLanguage
  categoryId: number
  freeCopies: number
}

// Mirrors BranchCopiesDto in the backend.
export type BranchCopies = {
  branchId: number
  nameLt: string
  nameEn: string
  address: string
  freeCopies: number
  totalCopies: number
}

// Mirrors BookDetailsDto in the backend.
export type BookDetails = {
  id: number
  title: string
  author: string
  isbn: string | null
  year: number | null
  language: BookLanguage
  description: string | null
  coverUrl: string
  category: Category
  branches: BranchCopies[]
}

export function getBooks(query: BookQuery, signal?: AbortSignal) {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== '' && value !== false) {
      params.set(name, String(value))
    }
  }
  return apiFetch<PagedResult<BookListItem>>(
    `/api/books?${params}`,
    { signal },
    'Nepavyko įkelti knygų.',
  )
}

export function getBook(id: number, signal?: AbortSignal) {
  return apiFetch<BookDetails>(
    `/api/books/${id}`,
    { signal },
    'Nepavyko įkelti knygos.',
  )
}
