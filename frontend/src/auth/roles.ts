import type { UserRole } from '../api/users.ts'

// Librarians and admins do the staff work (return confirmation, and administration later).
export const staffRoles: UserRole[] = ['Librarian', 'Admin']
