import type { IconType } from 'react-icons'
import {
  MdBookmark,
  MdCancel,
  MdCheckCircle,
  MdEmojiEvents,
  MdHelpOutline,
  MdHourglassTop,
  MdHowToVote,
  MdLibraryAddCheck,
  MdLocalShipping,
  MdMenuBook,
  MdSchedule,
  MdWarning,
} from 'react-icons/md'
import type { CopyState } from '../api/copies.ts'
import type { SuggestionStatus } from '../api/suggestions.ts'
import type { WishlistStatus } from '../api/voting.ts'

// Readers (voting page, "Mano knygos") and staff (Administravimas) see the same badge colour and icon for the same
// status, so a status is recognised at a glance; the words come from useLabels.
type StatusLook = { color: string; icon: IconType }

export const wishlistStatusLooks: Record<WishlistStatus, StatusLook> = {
  Proposed: { color: 'gray', icon: MdHowToVote },
  Won: { color: 'brand', icon: MdEmojiEvents },
  Ordered: { color: 'yellow', icon: MdLocalShipping },
  InLibrary: { color: 'green', icon: MdLibraryAddCheck },
}

export const suggestionStatusLooks: Record<SuggestionStatus, StatusLook> = {
  New: { color: 'gray', icon: MdSchedule },
  AddedToWishlist: { color: 'green', icon: MdCheckCircle },
  Dismissed: { color: 'red', icon: MdCancel },
}

// The scan page and the staff copies list. A loan's states on "Mano knygos" reuse the icons; Borrowed stays gray
// here so it never looks like Available.
export const copyStateLooks: Record<CopyState, StatusLook> = {
  Available: { color: 'green', icon: MdCheckCircle },
  Reserved: { color: 'brand', icon: MdBookmark },
  Borrowed: { color: 'gray', icon: MdMenuBook },
  Overdue: { color: 'red', icon: MdWarning },
  ReturnPending: { color: 'yellow', icon: MdHourglassTop },
  Lost: { color: 'red', icon: MdHelpOutline },
}
