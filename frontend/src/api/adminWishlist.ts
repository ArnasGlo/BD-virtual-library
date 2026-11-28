import { apiFetch } from './client.ts'
import type { WishlistStatus } from './voting.ts'

// Mirrors WishlistItemDto in the backend. votes are in the open round; canDelete is false once anyone ever voted.
export type WishlistItem = {
  id: number
  title: string
  author: string
  isbn: string | null
  note: string | null
  status: WishlistStatus
  createdAt: string
  coverUrl: string | null
  votes: number
  canDelete: boolean
  bookId: number | null
  bookTitle: string | null
}

// Mirrors SaveWishlistItemRequest in the backend: the same fields for adding and editing.
export type WishlistItemInput = {
  title: string
  author: string
  isbn: string | null
  note: string | null
}

export function getWishlist(signal?: AbortSignal) {
  return apiFetch<WishlistItem[]>(
    '/api/admin/wishlist',
    { signal },
    'Nepavyko įkelti pageidaujamų knygų.',
  )
}

export function createWishlistItem(item: WishlistItemInput) {
  return apiFetch<WishlistItem>(
    '/api/admin/wishlist',
    { method: 'POST', body: JSON.stringify(item) },
    'Nepavyko pridėti knygos.',
  )
}

export function updateWishlistItem(id: number, item: WishlistItemInput) {
  return apiFetch<WishlistItem>(
    `/api/admin/wishlist/${id}`,
    { method: 'PUT', body: JSON.stringify(item) },
    'Nepavyko išsaugoti knygos.',
  )
}

export function deleteWishlistItem(id: number) {
  return apiFetch<null>(
    `/api/admin/wishlist/${id}`,
    { method: 'DELETE' },
    'Nepavyko ištrinti knygos.',
  )
}

// The target status, not "next", so a double click asks for the same move twice and the second is refused.
export function changeWishlistStatus(
  id: number,
  status: WishlistStatus,
  bookId: number | null = null,
) {
  return apiFetch<null>(
    `/api/admin/wishlist/${id}/status`,
    { method: 'POST', body: JSON.stringify({ status, bookId }) },
    'Nepavyko pakeisti būsenos.',
  )
}
