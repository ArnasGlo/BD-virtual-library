import { useTranslation } from 'react-i18next'
import { Alert, Button, Group, Modal, Text } from '@mantine/core'
import { useState } from 'react'
import { ApiError } from '../../api/client.ts'
import { markLost } from '../../api/loans.ts'
import type { PendingReturn } from '../../api/loans.ts'
import { formatCopyCode } from '../../components/copyCode.ts'

// A mismatch from the pending returns or an overdue loan never brought back.
type LostRow = Pick<PendingReturn, 'loanId' | 'title' | 'code'>

type MarkLostModalProps = {
  opened: boolean
  row: LostRow | null
  onClose: () => void
  onDone: (row: LostRow) => void
  // 404/409: someone else confirmed the return, marked it lost, or the reader returned it meanwhile.
  onOutdated: () => void
}

// The page keys this per row, so busy and error start fresh for each one.
function MarkLostModal({
  opened,
  row,
  onClose,
  onDone,
  onOutdated,
}: MarkLostModalProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'markLostModal' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Stays open while the request runs, so a late answer can't act on another row.
  function handleClose() {
    if (!busy) {
      onClose()
    }
  }

  async function handleConfirm(row: LostRow) {
    setBusy(true)
    setError(null)
    try {
      await markLost(row.loanId)
      setBusy(false)
      onDone(row)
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
      title={t('title')}
      centered
      closeButtonProps={{ 'aria-label': t('close'), disabled: busy }}
    >
      {row && (
        <>
          <Text size="sm">
            {t('body', { title: row.title, code: formatCopyCode(row.code) })}
          </Text>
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
              color="red"
              loading={busy}
              onClick={() => handleConfirm(row)}
            >
              {t('confirm')}
            </Button>
          </Group>
        </>
      )}
    </Modal>
  )
}

export default MarkLostModal
