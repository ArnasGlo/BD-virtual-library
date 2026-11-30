import { useTranslation } from 'react-i18next'
import { Avatar, Badge, Image } from '@mantine/core'
import { Fragment } from 'react'
import { MdExitToApp } from 'react-icons/md'
import { NavLink, useMatch } from 'react-router'
import logo from '../assets/viko-logo.jpg'
import { useLabels } from '../i18n/useLabels.ts'
import { useAuth } from '../auth/useAuth.ts'
import CategorySubmenu from './CategorySubmenu.tsx'
import { navItems } from './navItems.ts'
import classes from './Sidebar.module.css'

type SidebarProps = {
  // Called when a link is clicked, so the drawer on small screens can close.
  onNavigate?: () => void
}

function Sidebar({ onNavigate }: SidebarProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'sidebar' })
  const labels = useLabels()
  const { user, signOut } = useAuth()
  // A book's page belongs to the catalog, so the catalog stays highlighted there.
  const onCatalog = useMatch('/catalog') !== null
  const onBook = useMatch('/books/:id') !== null
  const inCatalog = onCatalog || onBook

  return (
    <aside className={classes.sidebar}>
      <div className={classes.brand}>
        {/* Size via props: Mantine's own Image styles override a CSS module class. */}
        <Image src={logo} alt="Vilniaus kolegija" w={48} h={48} radius="sm" />
      </div>

      <div className={classes.user}>
        <Avatar size={48} radius="xl" color="brand">
          {user.displayName.charAt(0)}
        </Avatar>
        <p className={classes.userName}>{user.displayName}</p>
        <p className={classes.userEmail}>{user.email}</p>
        <Badge variant="light" mt={8}>
          {labels.role(user.role)}
        </Badge>
      </div>

      <nav className={classes.nav}>
        {navItems
          .filter((item) => !item.roles || item.roles.includes(user.role))
          .map((item) => {
            const isCatalog = item.path === '/catalog'
            const active = isCatalog && inCatalog
            return (
              <Fragment key={item.path}>
                <NavLink
                  to={item.path}
                  end
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    isActive || active
                      ? `${classes.navItem} ${classes.navItemActive}`
                      : classes.navItem
                  }
                >
                  <item.icon size={20} aria-hidden="true" />
                  <span>{t(`nav.${item.key}`)}</span>
                </NavLink>
                {active && <CategorySubmenu onNavigate={onNavigate} />}
              </Fragment>
            )
          })}
      </nav>

      <button
        type="button"
        className={`${classes.navItem} ${classes.signOut}`}
        onClick={signOut}
      >
        <MdExitToApp size={20} aria-hidden="true" />
        <span>{t('signOut')}</span>
      </button>
    </aside>
  )
}

export default Sidebar
