import { apiFetch } from './client.ts'
import type { CopyState } from './copies.ts'

// Mirrors StaffCopyDto in the backend. Staff only, so the full code is included.
export type StaffCopy = {
  id: number
  code: string
  branchId: number
  branchNameLt: string
  state: CopyState
}

// Mirrors BookCopiesDto in the backend: the copies that need a label (not Lost), by branch then code.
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
