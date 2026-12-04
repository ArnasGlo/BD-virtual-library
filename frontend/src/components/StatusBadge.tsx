import { Badge } from '@mantine/core'
import type { ReactNode } from 'react'
import type { IconType } from 'react-icons'

type StatusBadgeProps = {
  color: string
  icon: IconType
  children: ReactNode
  // The longer meaning, for a short label (shown on hover).
  title?: string
  className?: string
}

// A status as colour + icon + one or two words: read at a glance, short enough not to be cut off on a phone.
function StatusBadge({
  color,
  icon: Icon,
  children,
  title,
  className,
}: StatusBadgeProps) {
  return (
    <Badge
      color={color}
      variant="light"
      leftSection={<Icon size={14} aria-hidden="true" />}
      title={title}
      className={className}
    >
      {children}
    </Badge>
  )
}

export default StatusBadge
