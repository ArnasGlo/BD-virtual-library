import type { UserRole } from '../api/users.ts'

// Librarians and admins do the staff work (return confirmation, administration).
export const staffRoles: UserRole[] = ['Librarian', 'Admin']
