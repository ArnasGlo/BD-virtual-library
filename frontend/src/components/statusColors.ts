import type { CopyState } from '../api/copies.ts'
import type { SuggestionStatus } from '../api/suggestions.ts'
import type { WishlistStatus } from '../api/voting.ts'

// Readers (voting page, "Mano knygos") and staff (Administravimas) see the same badge colour for the same status;
// the words come from useLabels.
export const wishlistStatusColors: Record<WishlistStatus, string> = {
  Proposed: 'gray',
  Won: 'brand',
  Ordered: 'yellow',
  InLibrary: 'green',
}

export const suggestionStatusColors: Record<SuggestionStatus, string> = {
  New: 'gray',
  AddedToWishlist: 'green',
  Dismissed: 'red',
}

// The scan page and the staff copies list.
export const copyStateColors: Record<CopyState, string> = {
  Available: 'green',
  Reserved: 'brand',
  Borrowed: 'gray',
  Overdue: 'red',
  ReturnPending: 'yellow',
  Lost: 'red',
}
