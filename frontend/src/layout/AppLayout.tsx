import { AppShell, Group, Image } from '@mantine/core'
import type { ReactNode } from 'react'
import logo from '../assets/viko-logo.png'

type AppLayoutProps = {
  children: ReactNode
}

function AppLayout({ children }: AppLayoutProps) {
  return (
    <AppShell header={{ height: 64 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md">
          <Image src={logo} alt="Vilniaus kolegija" h={40} w="auto" />
        </Group>
      </AppShell.Header>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  )
}

export default AppLayout
