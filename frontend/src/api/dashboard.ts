import { apiFetch } from './client.ts'

// Mirrors DashboardDto in the backend. library is null for readers.
export type Dashboard = {
  borrowedCount: number
  dueSoonCount: number
  overdueCount: number
  readThisYear: number
  // Returns from 1 January to this date last year.
  readLastYearToDate: number
  mostUrgentLoan: UrgentLoan | null
  // 12 months, oldest first; month is the first day (YYYY-MM-01).
  booksPerMonth: { month: string; count: number }[]
  topCategories: { nameLt: string; nameEn: string; count: number }[]
  library: LibraryStats | null
}

// daysLeft counts Vilnius calendar days, negative once a day or more overdue.
export type UrgentLoan = {
  bookId: number
  title: string
  dueAt: string
  daysLeft: number
  isOverdue: boolean
}

export type LibraryStats = {
  activeLoans: number
  overdue: number
  pendingReturns: number
  reservationsWaiting: number
}

export function getDashboard(signal?: AbortSignal) {
  return apiFetch<Dashboard>(
    '/api/dashboard',
    { signal },
    'Nepavyko įkelti pradžios puslapio.',
  )
}
