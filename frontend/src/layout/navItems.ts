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
  // Under sidebar.nav in the language files.
  key:
    | 'dashboard'
    | 'catalog'
    | 'myBooks'
    | 'scan'
    | 'voting'
    | 'returns'
    | 'admin'
  path: string
  icon: IconType
  // Only these roles see the entry; without it, everyone does. The backend still checks the role.
  roles?: UserRole[]
}

// The sidebar renders this list; a new page adds an entry here and a route in App.tsx.
export const navItems: NavItem[] = [
  { key: 'dashboard', path: '/', icon: MdDashboard },
  { key: 'catalog', path: '/catalog', icon: MdMenuBook },
  { key: 'myBooks', path: '/my-books', icon: MdHistory },
  { key: 'scan', path: '/scan', icon: MdQrCodeScanner },
  { key: 'voting', path: '/voting', icon: MdHowToVote },
  {
    key: 'returns',
    path: '/returns',
    icon: MdAssignmentReturn,
    roles: staffRoles,
  },
  {
    key: 'admin',
    path: '/admin',
    icon: MdAdminPanelSettings,
    roles: staffRoles,
  },
]
