import { Alert, Anchor, Button, Text } from '@mantine/core'
import { useState } from 'react'
import { Link } from 'react-router'
import type { BranchCopies } from '../../api/books.ts'
import { ApiError } from '../../api/client.ts'
import { joinQueue, reserve } from '../../api/reservations.ts'
import type {
  MyReservations,
  QueueEntry,
  Reservation,
} from '../../api/reservations.ts'
import CopyCodeTail from '../../components/CopyCodeTail.tsx'
import { formatPickupDeadline } from '../../components/pickupDeadline.ts'
import classes from './HoldAction.module.css'

const text = {
  reserve: 'Rezervuoti',
  joinQueue: 'Stoti į eilę',
  reserved: 'Knyga rezervuota',
  reservedAt: (branch: string, date: string) =>
    `${branch}, atsiimkite iki ${date} imtinai.`,
  queued: 'Laukiate eilėje',
  queuedAt: (branch: string, position: number) =>
    `${branch}, vieta eilėje: ${position}.`,
  myReservations: 'Mano rezervacijos',
  mineFailed: 'Nepavyko patikrinti jūsų rezervacijų',
  failed: 'Nepavyko',
}

type HoldActionProps = {
  bookId: number
  branch: BranchCopies | undefined
  mine: MyReservations | undefined
  mineError: Error | undefined
  onReserved: (reservation: Reservation) => void
  onQueued: (entry: QueueEntry) => void
  // The backend refused with 409, so the free counts or your holds on screen may be out of date.
  onRefused: () => void
}

// The button under the branch cards, or what you already hold, since a title can be held only once.
function HoldAction({
  bookId,
  branch,
  mine,
  mineError,
  onReserved,
  onQueued,
  onRefused,
}: HoldActionProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (mineError) {
    return (
      <Alert color="red" title={text.mineFailed} className={classes.root}>
        {mineError.message}
      </Alert>
    )
  }

  const myReservations = (
    <Anchor component={Link} to="/reservations" className={classes.link}>
      {text.myReservations}
    </Anchor>
  )

  const reservation = mine?.reservations.find((r) => r.bookId === bookId)
  if (reservation) {
    return (
      <Alert color="brand" title={text.reserved} className={classes.root}>
        <Text size="sm">
          {text.reservedAt(
            reservation.branchNameLt,
            formatPickupDeadline(reservation.expiresAt),
          )}
        </Text>
        <CopyCodeTail tail={reservation.copyCodeTail} />
        {myReservations}
      </Alert>
    )
  }

  const entry = mine?.queue.find((q) => q.bookId === bookId)
  if (entry) {
    return (
      <Alert color="brand" title={text.queued} className={classes.root}>
        <Text size="sm">
          {text.queuedAt(entry.branchNameLt, entry.position)}
        </Text>
        {myReservations}
      </Alert>
    )
  }

  if (!branch) {
    return null
  }

  const hasFreeCopy = branch.freeCopies > 0

  async function handleClick(branchId: number) {
    setBusy(true)
    setError(null)
    try {
      if (hasFreeCopy) {
        onReserved(await reserve(bookId, branchId))
      } else {
        onQueued(await joinQueue(bookId, branchId))
      }
    } catch (err) {
      setError((err as Error).message)
      if (err instanceof ApiError && err.status === 409) {
        onRefused()
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={classes.root}>
      {error && (
        <Alert color="red" title={text.failed} mb="sm">
          {error}
        </Alert>
      )}
      <Button
        fullWidth
        loading={busy}
        // Until /mine loads we can't tell whether you already hold this title.
        disabled={!mine}
        onClick={() => handleClick(branch.branchId)}
      >
        {hasFreeCopy ? text.reserve : text.joinQueue}
      </Button>
    </div>
  )
}

export default HoldAction
