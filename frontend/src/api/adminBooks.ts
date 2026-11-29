import { apiFetch } from './client.ts'
import type { CopyState } from './copies.ts'

// Mirrors StaffCopyDto in the backend. Staff only, so the full code is included.
export type StaffCopy = {
  id: number
  code: string
  branchId: number
  branchNameLt: string
  state: CopyState
  // Never loaned or reserved, so deleting it loses no history.
  canDelete: boolean
}

// Mirrors BookCopiesDto in the backend: every copy, Lost ones too, by branch then code.
export type BookCopies = {
  bookId: number
  title: string
  copies: StaffCopy[]
}

export function getBookCopies(bookId: number, signal?: AbortSignal) {
  return apiFetch<BookCopies>(
    `/api/admin/books/${bookId}/copies`,
    { signal },
    'Nepavyko įkelti egzempliorių.',
  )
}

// Mirrors BookLookupDto in the backend. coverUrl is Google's image, only for a preview: the server downloads the
// cover itself when the form is saved.
export type BookLookup = {
  title: string
  author: string
  year: number | null
  coverUrl: string | null
}

export function lookupIsbn(isbn: string) {
  return apiFetch<BookLookup>(
    `/api/admin/books/lookup?isbn=${encodeURIComponent(isbn)}`,
    {},
    'Nepavyko rasti knygos pagal ISBN.',
  )
}
