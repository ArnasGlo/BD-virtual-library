import { Center, Drawer, Loader, useMantineTheme } from '@mantine/core'
import { useDisclosure, useMediaQuery } from '@mantine/hooks'
import { Suspense } from 'react'
import { Outlet } from 'react-router'
import Sidebar from './Sidebar.tsx'
import Topbar from './Topbar.tsx'
import classes from './AppLayout.module.css'

// Sidebar on the left, top bar above the page. Below the md breakpoint the sidebar
// moves into a drawer opened from the top bar, so the page gets the full width.
function AppLayout() {
  const theme = useMantineTheme()
  // Read on first render, so phones never flash the desktop sidebar.
  const compact = useMediaQuery(
    `(width < ${theme.breakpoints.md})`,
    undefined,
    {
      getInitialValueInEffect: false,
    },
  )
  const [navOpened, nav] = useDisclosure(false)

  // Only one Sidebar is mounted, so its categories load once.
  return (
    <div
      className={
        compact ? `${classes.shell} ${classes.compact}` : classes.shell
      }
    >
      {compact ? (
        <Drawer
          opened={navOpened}
          onClose={nav.close}
          size="var(--app-sidebar-width)"
          withCloseButton={false}
          padding={0}
          classNames={{ body: classes.drawerBody }}
        >
          <Sidebar onNavigate={nav.close} />
        </Drawer>
      ) : (
        <Sidebar />
      )}
      <div className={classes.main}>
        <Topbar
          menuOpened={navOpened}
          onMenuClick={compact ? nav.toggle : undefined}
        />
        <main className={classes.content}>
          <Suspense
            fallback={
              <Center>
                <Loader />
              </Center>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}

export default AppLayout
