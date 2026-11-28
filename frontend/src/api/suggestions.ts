import { apiFetch } from './client.ts'
import type { WishlistItem, WishlistItemInput } from './adminWishlist.ts'

// Mirrors SuggestionStatus in the backend.
export type SuggestionStatus = 'New' | 'AddedToWishlist' | 'Dismissed'

// Mirrors SuggestionDto in the backend.
export type Suggestion = {
  id: number
  title: string
  author: string | null
  linkOrIsbn: string | null
  note: string | null
  status: SuggestionStatus
  createdAt: string
  suggestedBy: string
}

// Mirrors CreateSuggestionRequest in the backend.
export type NewSuggestion = {
  title: string
  author: string | null
  linkOrIsbn: string | null
  note: string | null
}

export function createSuggestion(suggestion: NewSuggestion) {
  return apiFetch<Suggestion>(
    '/api/suggestions',
    { method: 'POST', body: JSON.stringify(suggestion) },
    'Nepavyko pasiūlyti knygos.',
  )
}

export function getMySuggestions(signal?: AbortSignal) {
  return apiFetch<Suggestion[]>(
    '/api/suggestions/mine',
    { signal },
    'Nepavyko įkelti pasiūlymų.',
  )
}

// Staff: everyone's suggestions, new ones first.
export function getAllSuggestions(signal?: AbortSignal) {
  return apiFetch<Suggestion[]>(
    '/api/admin/suggestions',
    { signal },
    'Nepavyko įkelti pasiūlymų.',
  )
}

// The item comes from staff's form, pre-filled from the suggestion and corrected.
export function addSuggestionToWishlist(id: number, item: WishlistItemInput) {
  return apiFetch<WishlistItem>(
    `/api/admin/suggestions/${id}/wishlist`,
    { method: 'POST', body: JSON.stringify(item) },
    'Nepavyko įtraukti pasiūlymo į sąrašą.',
  )
}

export function dismissSuggestion(id: number) {
  return apiFetch<null>(
    `/api/admin/suggestions/${id}/dismiss`,
    { method: 'POST' },
    'Nepavyko atmesti pasiūlymo.',
  )
}
