import { Alert, Button, Group, Modal, Text } from '@mantine/core'
import { useState } from 'react'
import { ApiError } from '../../api/client.ts'
import { markLost } from '../../api/loans.ts'
import type { PendingReturn } from '../../api/loans.ts'
import { formatCopyCode } from '../../components/copyCode.ts'

const text = {
  title: 'Pažymėti prarastu?',
  body: (title: string, code: string) =>
    `„${title}“ (${code}) bus pažymėtas prarastu ir išimtas iš apyvartos. Jei knyga vėliau atsiras, ją galima grąžinti į apyvartą.`,
  confirm: 'Pažymėti prarastu',
  back: 'Grįžti',
  close: 'Uždaryti',
  failed: 'Nepavyko',
}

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
      title={text.title}
      centered
      closeButtonProps={{ 'aria-label': text.close, disabled: busy }}
    >
      {row && (
        <>
          <Text size="sm">
            {text.body(row.title, formatCopyCode(row.code))}
          </Text>
          {error && (
            <Alert color="red" title={text.failed} mt="md">
              {error}
            </Alert>
          )}
          <Group justify="flex-end" mt="lg">
            <Button variant="default" onClick={handleClose} disabled={busy}>
              {text.back}
            </Button>
            <Button
              color="red"
              loading={busy}
              onClick={() => handleConfirm(row)}
            >
              {text.confirm}
            </Button>
          </Group>
        </>
      )}
    </Modal>
  )
}

export default MarkLostModal
