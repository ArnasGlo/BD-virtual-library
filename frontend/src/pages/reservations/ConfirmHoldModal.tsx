import { Alert, Button, Group, Modal, Text } from '@mantine/core'
import { useState } from 'react'
import { cancelReservation, leaveQueue } from '../../api/reservations.ts'
import type { HoldRow } from './holdRows.ts'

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
  row: HoldRow | null
  onClose: () => void
  onDone: (row: HoldRow) => void
}

function ConfirmHoldModal({
  opened,
  row,
  onClose,
  onDone,
}: ConfirmHoldModalProps) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={row ? text[row.kind].title : ''}
      centered
      closeButtonProps={{ 'aria-label': text.close }}
    >
      {/* Keyed per row, so an error from one row doesn't show on the next. */}
      {row && (
        <ConfirmHoldForm
          key={`${row.kind}-${row.hold.id}`}
          row={row}
          onClose={onClose}
          onDone={onDone}
        />
      )}
    </Modal>
  )
}

type ConfirmHoldFormProps = {
  row: HoldRow
  onClose: () => void
  onDone: (row: HoldRow) => void
}

function ConfirmHoldForm({ row, onClose, onDone }: ConfirmHoldFormProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleConfirm() {
    setBusy(true)
    setError(null)
    try {
      if (row.kind === 'reservation') {
        await cancelReservation(row.hold.id)
      } else {
        await leaveQueue(row.hold.id)
      }
      onDone(row)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <>
      <Text size="sm">{text[row.kind].body(row.hold.title)}</Text>
      {error && (
        <Alert color="red" title={text.failed} mt="md">
          {error}
        </Alert>
      )}
      <Group justify="flex-end" mt="lg">
        <Button variant="default" onClick={onClose} disabled={busy}>
          {text.back}
        </Button>
        <Button color="red" loading={busy} onClick={handleConfirm}>
          {text[row.kind].confirm}
        </Button>
      </Group>
    </>
  )
}

export default ConfirmHoldModal
