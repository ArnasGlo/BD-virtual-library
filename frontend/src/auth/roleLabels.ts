import type { UserRole } from '../api/users.ts'

export const roleLabels: Record<UserRole, string> = {
  Student: 'Studentas',
  Librarian: 'Bibliotekininkas',
  Admin: 'Administratorius',
}
