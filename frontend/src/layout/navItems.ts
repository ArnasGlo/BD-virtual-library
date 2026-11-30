import type { IconType } from 'react-icons'
import {
  MdAdminPanelSettings,
  MdAssignmentReturn,
  MdDashboard,
  MdHistory,
  MdHowToVote,
  MdMenuBook,
  MdQrCodeScanner,
} from 'react-icons/md'
import type { UserRole } from '../api/users.ts'
import { staffRoles } from '../auth/roles.ts'

export type NavItem = {
  label: string
  path: string
  icon: IconType
  // Only these roles see the entry; without it, everyone does. The backend still checks the role.
  roles?: UserRole[]
}

// The sidebar renders this list; a new page adds an entry here and a route in App.tsx.
export const navItems: NavItem[] = [
  { label: 'Pradžia', path: '/', icon: MdDashboard },
  { label: 'Katalogas', path: '/catalog', icon: MdMenuBook },
  { label: 'Mano knygos', path: '/my-books', icon: MdHistory },
  { label: 'Skenuoti QR', path: '/scan', icon: MdQrCodeScanner },
  { label: 'Balsavimas', path: '/voting', icon: MdHowToVote },
  {
    label: 'Grąžinimai',
    path: '/returns',
    icon: MdAssignmentReturn,
    roles: staffRoles,
  },
  {
    label: 'Administravimas',
    path: '/admin',
    icon: MdAdminPanelSettings,
    roles: staffRoles,
  },
]
