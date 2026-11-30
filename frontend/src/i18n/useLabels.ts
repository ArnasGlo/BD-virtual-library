import { useTranslation } from 'react-i18next'
import type { BookLanguage } from '../api/books.ts'
import type { CopyState } from '../api/copies.ts'
import type { SuggestionStatus } from '../api/suggestions.ts'
import type { UserRole } from '../api/users.ts'
import type { WishlistStatus } from '../api/voting.ts'

// Words for the backend's enum values, the same on every page that shows them.
export function useLabels() {
  const { t } = useTranslation()
  return {
    role: (role: UserRole) => t(`role.${role}`),
    bookLanguage: (language: BookLanguage) => t(`bookLanguage.${language}`),
    wishlistStatus: (status: WishlistStatus) => t(`status.wishlist.${status}`),
    suggestionStatus: (status: SuggestionStatus) =>
      t(`status.suggestion.${status}`),
    copyState: (state: CopyState) => t(`status.copy.${state}`),
  }
}
