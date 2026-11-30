import { apiFetch } from './client.ts'

// Mirrors CopyState in the backend.
export type CopyState =
  'Available' | 'Reserved' | 'Borrowed' | 'Overdue' | 'ReturnPending' | 'Lost'

// Mirrors CopyAction in the backend: what the scan page offers for this copy.
export type CopyAction = 'None' | 'Borrow' | 'Return'

// Mirrors CopyScanDto in the backend. The branch is the copy's home branch.
export type CopyScan = {
  bookId: number
  title: string
  author: string
  coverUrl: string
  branchId: number
  branchNameLt: string
  branchNameEn: string
  state: CopyState
  action: CopyAction
}

export function scanCopy(code: string, signal?: AbortSignal) {
  return apiFetch<CopyScan>(
    `/api/copies/${encodeURIComponent(code)}`,
    { signal },
    'api.scanCopy',
  )
}
