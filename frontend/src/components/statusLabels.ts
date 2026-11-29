import type { CopyState } from '../api/copies.ts'
import type { SuggestionStatus } from '../api/suggestions.ts'
import type { WishlistStatus } from '../api/voting.ts'

type StatusLabel = { label: string; color: string }

// Readers (voting page, "Mano knygos") and staff (Administravimas) see the same words for the same status.
export const wishlistStatusLabels: Record<WishlistStatus, StatusLabel> = {
  Proposed: { label: 'Balsuojama', color: 'gray' },
  Won: { label: 'Laimėjo', color: 'brand' },
  Ordered: { label: 'Užsakyta', color: 'yellow' },
  InLibrary: { label: 'Bibliotekoje', color: 'green' },
}

export const suggestionStatusLabels: Record<SuggestionStatus, StatusLabel> = {
  New: { label: 'Naujas', color: 'gray' },
  AddedToWishlist: { label: 'Įtrauktas į sąrašą', color: 'green' },
  Dismissed: { label: 'Atmestas', color: 'red' },
}

// The scan page and the staff copies list.
export const copyStateLabels: Record<CopyState, StatusLabel> = {
  Available: { label: 'Laisva', color: 'green' },
  Reserved: { label: 'Rezervuota', color: 'brand' },
  Borrowed: { label: 'Paskolinta', color: 'gray' },
  Overdue: { label: 'Vėluoja', color: 'red' },
  ReturnPending: { label: 'Laukia patvirtinimo', color: 'yellow' },
  Lost: { label: 'Prarasta', color: 'red' },
}
