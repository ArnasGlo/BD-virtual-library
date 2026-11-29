import type { BookLanguage } from './books.ts'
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

// Mirrors AdminBookDto in the backend: the book form's data. coverStored: coverUrl points at an image kept in the
// database, not an outside link the form may show for editing.
export type AdminBook = {
  id: number
  title: string
  author: string
  isbn: string | null
  year: number | null
  language: BookLanguage
  categoryId: number
  description: string | null
  coverUrl: string
  coverStored: boolean
  canDelete: boolean
}

// Where the saved book's cover comes from; 'keep' leaves an edited book's cover as it is.
export type CoverSource =
  | { kind: 'keep' }
  | { kind: 'isbn' }
  | { kind: 'url'; url: string }
  | { kind: 'file'; file: File }

// Mirrors SaveBookRequest in the backend, without the cover fields.
export type BookInput = {
  title: string
  author: string
  isbn: string | null
  year: number | null
  language: BookLanguage
  categoryId: number
  description: string | null
}

// A form, not JSON, so the cover file can go with the fields in one request.
function bookForm(book: BookInput, cover: CoverSource) {
  const form = new FormData()
  for (const [name, value] of Object.entries(book)) {
    if (value !== null) {
      form.set(name, String(value))
    }
  }
  if (cover.kind === 'isbn') {
    form.set('coverFromIsbn', 'true')
  } else if (cover.kind === 'url') {
    form.set('coverUrl', cover.url)
  } else if (cover.kind === 'file') {
    form.set('cover', cover.file)
  }
  return form
}

export function getAdminBook(id: number, signal?: AbortSignal) {
  return apiFetch<AdminBook>(
    `/api/admin/books/${id}`,
    { signal },
    'Nepavyko įkelti knygos.',
  )
}

export function createBook(book: BookInput, cover: CoverSource) {
  return apiFetch<AdminBook>(
    '/api/admin/books',
    { method: 'POST', body: bookForm(book, cover) },
    'Nepavyko išsaugoti knygos.',
  )
}

export function updateBook(id: number, book: BookInput, cover: CoverSource) {
  return apiFetch<AdminBook>(
    `/api/admin/books/${id}`,
    { method: 'PUT', body: bookForm(book, cover) },
    'Nepavyko išsaugoti knygos.',
  )
}

export function deleteBook(id: number) {
  return apiFetch<null>(
    `/api/admin/books/${id}`,
    { method: 'DELETE' },
    'Nepavyko ištrinti knygos.',
  )
}

export function addCopies(bookId: number, branchId: number, count: number) {
  return apiFetch<StaffCopy[]>(
    `/api/admin/books/${bookId}/copies`,
    { method: 'POST', body: JSON.stringify({ branchId, count }) },
    'Nepavyko pridėti egzempliorių.',
  )
}

export function deleteCopy(copyId: number) {
  return apiFetch<null>(
    `/api/admin/copies/${copyId}`,
    { method: 'DELETE' },
    'Nepavyko ištrinti egzemplioriaus.',
  )
}

export function markCopyFound(copyId: number) {
  return apiFetch<null>(
    `/api/admin/copies/${copyId}/found`,
    { method: 'POST' },
    'Nepavyko pažymėti egzemplioriaus rastu.',
  )
}
