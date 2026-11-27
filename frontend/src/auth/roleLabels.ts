import type { UserRole } from '../api/users.ts'

export const roleLabels: Record<UserRole, string> = {
  Reader: 'Skaitytojas',
  Librarian: 'Bibliotekininkas',
  Admin: 'Administratorius',
}
