import { apiFetch } from './client.ts'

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
