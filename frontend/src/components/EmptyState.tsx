import { Group, Text } from '@mantine/core'
import type { ReactNode } from 'react'
import type { IconType } from 'react-icons'

type EmptyStateProps = {
  icon: IconType
  children: ReactNode
}

// An empty list as an icon and one short line, so it reads at a glance instead of as a paragraph.
function EmptyState({ icon: Icon, children }: EmptyStateProps) {
  return (
    <Group gap="sm" wrap="nowrap" c="dimmed">
      <Icon size={28} aria-hidden="true" />
      <Text c="dimmed">{children}</Text>
    </Group>
  )
}

export default EmptyState
