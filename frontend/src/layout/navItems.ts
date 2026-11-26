import type { IconType } from 'react-icons'
import { MdHistory, MdMenuBook, MdQrCodeScanner } from 'react-icons/md'

export type NavItem = {
  label: string
  path: string
  icon: IconType
}

// The sidebar renders this list; a new page adds an entry here and a route in App.tsx.
export const navItems: NavItem[] = [
  { label: 'Katalogas', path: '/', icon: MdMenuBook },
  { label: 'Mano rezervacijos', path: '/reservations', icon: MdHistory },
  { label: 'Skenuoti QR', path: '/scan', icon: MdQrCodeScanner },
]
