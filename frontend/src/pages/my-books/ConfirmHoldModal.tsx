import { Alert, Button, Group, Modal, Text } from '@mantine/core'
import { useState } from 'react'
import { ApiError } from '../../api/client.ts'
import { cancelReservation, leaveQueue } from '../../api/reservations.ts'
import type { CancellableRow } from './holdRows.ts'

const text = {
  reservation: {
    title: 'Atšaukti rezervaciją?',
    body: (title: string) =>
      `Rezervuotas „${title}“ egzempliorius atiteks kitam skaitytojui eilėje arba vėl bus laisvas.`,
    confirm: 'Atšaukti rezervaciją',
  },
  queue: {
    title: 'Palikti eilę?',
    body: (title: string) =>
      `Prarasite savo vietą eilėje knygai „${title}“. Vėl stojant į eilę, vieta bus eilės gale.`,
    confirm: 'Palikti eilę',
  },
  // Not "Atšaukti": that already means cancelling the reservation here.
  back: 'Grįžti',
  close: 'Uždaryti',
  failed: 'Nepavyko',
}

type ConfirmHoldModalProps = {
  opened: boolean
  row: CancellableRow | null
  onClose: () => void
  onDone: (row: CancellableRow) => void
  // 404/409: the row changed on the server (expired, or the queue place became a reservation).
  onOutdated: () => void
}

// The page keys this per row, so busy and error start fresh for each one.
function ConfirmHoldModal({
  opened,
  row,
  onClose,
  onDone,
  onOutdated,
}: ConfirmHoldModalProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Escape, a click outside, the X and "Grįžti" all come here. Staying open while the request runs keeps
  // one request at a time, so a late answer can't close another row's dialog or bring back a removed row.
  function handleClose() {
    if (!busy) {
      onClose()
    }
  }

  async function handleConfirm(row: CancellableRow) {
    setBusy(true)
    setError(null)
    try {
      if (row.kind === 'reservation') {
        await cancelReservation(row.hold.id)
      } else {
        await leaveQueue(row.hold.id)
      }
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
      title={row ? text[row.kind].title : ''}
      centered
      closeButtonProps={{ 'aria-label': text.close, disabled: busy }}
    >
      {row && (
        <>
          <Text size="sm">{text[row.kind].body(row.hold.title)}</Text>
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
              {text[row.kind].confirm}
            </Button>
          </Group>
        </>
      )}
    </Modal>
  )
}

export default ConfirmHoldModal
