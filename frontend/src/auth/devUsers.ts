import type { UserRole } from '../api/users.ts'

// Mirrors the users in the backend's DemoSeeder.cs.
export const devUsers: { externalId: string; name: string; role: UserRole }[] =
  [
    { externalId: 'dev-student-1', name: 'Ieva Kazlauskaitė', role: 'Student' },
    { externalId: 'dev-student-2', name: 'Mantas Jonaitis', role: 'Student' },
    { externalId: 'dev-student-3', name: 'Lukas Petrauskas', role: 'Student' },
    {
      externalId: 'dev-librarian-1',
      name: 'Rasa Vaitkienė',
      role: 'Librarian',
    },
    { externalId: 'dev-admin-1', name: 'Tomas Stankevičius', role: 'Admin' },
  ]
