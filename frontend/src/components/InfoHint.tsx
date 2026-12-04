import { useTranslation } from 'react-i18next'
import { ActionIcon, Popover, Text } from '@mantine/core'
import { MdInfoOutline } from 'react-icons/md'

type InfoHintProps = {
  children: string
}

// How a section works, one click away instead of a paragraph above it. A popover, not a tooltip: tooltips need a
// hover, which a phone doesn't have.
function InfoHint({ children }: InfoHintProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'infoHint' })

  return (
    <Popover width={320} position="bottom-start" withArrow shadow="md">
      <Popover.Target>
        <ActionIcon
          variant="subtle"
          color="gray"
          radius="xl"
          aria-label={t('label')}
        >
          <MdInfoOutline size={20} aria-hidden="true" />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown>
        <Text size="sm">{children}</Text>
      </Popover.Dropdown>
    </Popover>
  )
}

export default InfoHint
