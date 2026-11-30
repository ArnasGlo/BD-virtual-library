import { useTranslation } from 'react-i18next'
import { Alert, Button, Group, Modal, Text } from '@mantine/core'
import { useState } from 'react'
import { ApiError } from '../../api/client.ts'

export type ConfirmAction = {
  title: string
  body: string
  confirmLabel: string
  color?: string
  run: () => Promise<unknown>
}

type ConfirmActionModalProps = {
  opened: boolean
  action: ConfirmAction | null
  onClose: () => void
  onDone: () => void
  // 404/409: someone else changed the row meanwhile, so the page reloads its list.
  onOutdated: () => void
}

// Deleting an item, ordering it and dismissing a suggestion can't be undone, so each asks first. The page keys this
// per action, so busy and error start fresh.
function ConfirmActionModal({
  opened,
  action,
  onClose,
  onDone,
  onOutdated,
}: ConfirmActionModalProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'confirmActionModal' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Stays open while the request runs, so a late answer can't act on another row.
  function handleClose() {
    if (!busy) {
      onClose()
    }
  }

  async function handleConfirm(action: ConfirmAction) {
    setBusy(true)
    setError(null)
    try {
      await action.run()
      setBusy(false)
      onDone()
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
      if (
        err instanceof ApiError &&
        (err.status === 404 || err.status === 409)
      ) {
        onOutdated()
      }
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={action?.title}
      centered
      closeButtonProps={{ 'aria-label': t('close'), disabled: busy }}
    >
      {action && (
        <>
          <Text size="sm">{action.body}</Text>
          {error && (
            <Alert color="red" title={t('failed')} mt="md">
              {error}
            </Alert>
          )}
          <Group justify="flex-end" mt="lg">
            <Button variant="default" onClick={handleClose} disabled={busy}>
              {t('back')}
            </Button>
            <Button
              color={action.color}
              loading={busy}
              onClick={() => handleConfirm(action)}
            >
              {action.confirmLabel}
            </Button>
          </Group>
        </>
      )}
    </Modal>
  )
}

export default ConfirmActionModal
