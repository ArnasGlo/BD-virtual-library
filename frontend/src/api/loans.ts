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
  branchNameEn: string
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
    'api.borrow',
  )
}

// Mirrors MyLoanDto in the backend. isOverdue and canExtend come from the backend's rules.
export type MyLoan = {
  id: number
  bookId: number
  title: string
  coverUrl: string
  branchId: number
  branchNameLt: string
  branchNameEn: string
  dueAt: string
  status: LoanStatus
  isOverdue: boolean
  extensionsLeft: number
  canExtend: boolean
}

export function getMyLoans(signal?: AbortSignal) {
  return apiFetch<MyLoan[]>('/api/me/loans', { signal }, 'api.getMyLoans')
}

export function extendLoan(id: number) {
  return apiFetch<MyLoan>(
    `/api/loans/${id}/extend`,
    { method: 'POST' },
    'api.extendLoan',
  )
}

export function returnCopy(code: string) {
  return apiFetch<Loan>(
    '/api/loans/return',
    { method: 'POST', body: JSON.stringify({ code }) },
    'api.returnCopy',
  )
}

// Mirrors PendingReturnDto in the backend. A mismatch is a return not confirmed within 5 days.
export type PendingReturn = {
  loanId: number
  code: string
  bookId: number
  title: string
  readerName: string
  branchNameLt: string
  branchNameEn: string
  returnedAt: string
  isMismatch: boolean
}

export function getPendingReturns(signal?: AbortSignal) {
  return apiFetch<PendingReturn[]>(
    '/api/loans/pending',
    { signal },
    'api.getPendingReturns',
  )
}

export function confirmReturn(code: string) {
  return apiFetch<null>(
    '/api/loans/confirm',
    { method: 'POST', body: JSON.stringify({ code }) },
    'api.confirmReturn',
  )
}

export function markLost(loanId: number) {
  return apiFetch<null>(
    `/api/loans/${loanId}/lost`,
    { method: 'POST' },
    'api.markLost',
  )
}

// Mirrors OverdueLoanDto in the backend: an active loan past its due date, the most overdue first.
export type OverdueLoan = {
  loanId: number
  code: string
  bookId: number
  title: string
  readerName: string
  branchNameLt: string
  branchNameEn: string
  dueAt: string
}

export function getOverdueLoans(signal?: AbortSignal) {
  return apiFetch<OverdueLoan[]>(
    '/api/loans/overdue',
    { signal },
    'api.getOverdueLoans',
  )
}
