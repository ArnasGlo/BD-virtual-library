import { apiFetch } from './client.ts'

// Mirrors WishlistStatus in the backend.
export type WishlistStatus = 'Proposed' | 'Won' | 'Ordered' | 'InLibrary'

// Mirrors VotingItemDto in the backend. Votes are in the current round.
export type VotingItem = {
  id: number
  title: string
  author: string
  createdAt: string
  votes: number
  coverUrl: string | null
}

// Mirrors VotingRoundDto in the backend. month is the round's first day (YYYY-MM-DD). isOpen is false between
// month end and the round being closed: votes are refused then.
export type VotingRound = {
  month: string
  isOpen: boolean
  myVoteItemId: number | null
  items: VotingItem[]
}

// Mirrors VotingWinnerDto in the backend. bookId is set once the book is in the catalog.
export type VotingWinner = {
  month: string
  itemId: number
  title: string
  author: string
  status: WishlistStatus
  bookId: number | null
  coverUrl: string | null
}

export function getCurrentRound(signal?: AbortSignal) {
  return apiFetch<VotingRound>(
    '/api/voting/current',
    { signal },
    'api.getCurrentRound',
  )
}

export function vote(wishlistItemId: number) {
  return apiFetch<null>(
    '/api/voting/current/vote',
    { method: 'PUT', body: JSON.stringify({ wishlistItemId }) },
    'api.vote',
  )
}

export function withdrawVote() {
  return apiFetch<null>(
    '/api/voting/current/vote',
    { method: 'DELETE' },
    'api.withdrawVote',
  )
}

export function getWinners(signal?: AbortSignal) {
  return apiFetch<VotingWinner[]>(
    '/api/voting/winners',
    { signal },
    'api.getWinners',
  )
}
