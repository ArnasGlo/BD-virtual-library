import { apiFetch } from './client.ts'

// Mirrors LoanStatus in the backend.
export type LoanStatus = 'Active' | 'ReturnPending' | 'Closed' | 'Lost'

// Mirrors LoanDto in the backend. The branch is where the book goes back to.
export type Loan = {
  id: number
  bookId: number
  title: string
  coverUrl: string
  branchId: number
  branchNameLt: string
  borrowedAt: string
  dueAt: string
  extensionCount: number
  returnedAt: string | null
  status: LoanStatus
}

export function borrow(code: string) {
  return apiFetch<Loan>(
    '/api/loans',
    { method: 'POST', body: JSON.stringify({ code }) },
    'Nepavyko pasiskolinti.',
  )
}

export function returnCopy(code: string) {
  return apiFetch<Loan>(
    '/api/loans/return',
    { method: 'POST', body: JSON.stringify({ code }) },
    'Nepavyko grąžinti.',
  )
}
