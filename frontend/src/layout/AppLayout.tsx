import { AppShell, Badge, Button, Group, Image, Text } from '@mantine/core'
import type { ReactNode } from 'react'
import logo from '../assets/viko-logo.png'
import { roleLabels } from '../auth/roleLabels.ts'
import { useAuth } from '../auth/useAuth.ts'

const text = {
  signOut: 'Atsijungti',
}

type AppLayoutProps = {
  children: ReactNode
}

function AppLayout({ children }: AppLayoutProps) {
  const { user, signOut } = useAuth()

  return (
    <AppShell header={{ height: 64 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Image src={logo} alt="Vilniaus kolegija" h={40} w="auto" />
          <Group gap="sm" wrap="nowrap">
            <Text fw={500} truncate visibleFrom="xs">
              {user.displayName}
            </Text>
            <Badge variant="light">{roleLabels[user.role]}</Badge>
            <Button variant="subtle" onClick={signOut}>
              {text.signOut}
            </Button>
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  )
}

export default AppLayout
