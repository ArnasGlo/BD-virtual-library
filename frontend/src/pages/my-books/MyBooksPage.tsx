import {
  Alert,
  Anchor,
  Badge,
  Button,
  Center,
  Loader,
  Table,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../api/client.ts'
import { extendLoan } from '../../api/loans.ts'
import type { MyLoan } from '../../api/loans.ts'
import BookCover from '../../components/BookCover.tsx'
import CopyCodeTail from '../../components/CopyCodeTail.tsx'
import { formatDateTime } from '../../components/formatDateTime.ts'
import { getMyHolds } from '../../components/myHolds.ts'
import { formatPickupDeadline } from '../../components/pickupDeadline.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import ConfirmHoldModal from './ConfirmHoldModal.tsx'
import { toRows, withLoan, withoutRow } from './holdRows.ts'
import type { CancellableRow, HoldRow } from './holdRows.ts'
import classes from './MyBooksPage.module.css'
import MySuggestions from './MySuggestions.tsx'

const text = {
  title: 'Mano knygos',
  loadFailed: 'Nepavyko įkelti jūsų knygų',
  empty: 'Neturite pasiskolintų ar rezervuotų knygų ir nelaukiate eilėje.',
  toCatalog: 'Ieškoti knygų kataloge',
  book: 'Knyga',
  branch: 'Padalinys',
  status: 'Būsena',
  pickUpBy: 'Atsiimti iki',
  returnBy: 'Grąžinti iki',
  borrowed: 'Paskolinta',
  overdue: 'Vėluoja',
  returnPending: 'Grąžinta, laukia patvirtinimo',
  reserved: 'Rezervuota',
  queued: (position: number) => `Eilėje: ${position}`,
  extensionsLeft: (count: number) => `Liko pratęsimų: ${count}`,
  extend: 'Pratęsti',
  extendFailed: 'Nepavyko pratęsti',
  cancel: 'Atšaukti',
  leave: 'Palikti eilę',
}

function StatusBadge({ row }: { row: HoldRow }) {
  if (row.kind === 'reservation') {
    return (
      <Badge color="brand" variant="light">
        {text.reserved}
      </Badge>
    )
  }
  if (row.kind === 'queue') {
    return (
      <Badge color="gray" variant="light">
        {text.queued(row.hold.position)}
      </Badge>
    )
  }
  if (row.hold.status !== 'Active') {
    return (
      <Badge color="gray" variant="light">
        {text.returnPending}
      </Badge>
    )
  }
  return row.hold.isOverdue ? (
    <Badge color="red" variant="light">
      {text.overdue}
    </Badge>
  ) : (
    <Badge color="green" variant="light">
      {text.borrowed}
    </Badge>
  )
}

// Loans, reservations and queue places in one list: everything you hold, and when each needs you next.
// Below it, the books you suggested for the wishlist and what staff did with them.
function MyBooksPage() {
  const {
    data: mine,
    error,
    setData,
    reload,
  } = useApiData((signal) => getMyHolds(signal), [])
  const [opened, { open, close }] = useDisclosure(false)
  // Kept after closing, so the modal's text doesn't vanish during its fade-out.
  const [selected, setSelected] = useState<CancellableRow | null>(null)
  const [extendingId, setExtendingId] = useState<number | null>(null)
  const [extendError, setExtendError] = useState<string | null>(null)

  function handleDone(row: CancellableRow) {
    if (mine) {
      setData(withoutRow(mine, row))
    }
    close()
  }

  async function handleExtend(loan: MyLoan) {
    setExtendingId(loan.id)
    setExtendError(null)
    try {
      const extended = await extendLoan(loan.id)
      if (mine) {
        setData(withLoan(mine, extended))
      }
    } catch (err) {
      setExtendError((err as Error).message)
      // Refused: the list on screen is out of date (someone queued, the loan went overdue), so reload it.
      if (err instanceof ApiError && err.status === 409) {
        reload()
      }
    } finally {
      setExtendingId(null)
    }
  }

  function actionFor(row: HoldRow) {
    if (row.kind === 'loan') {
      return (
        row.hold.canExtend && (
          <Button
            variant="default"
            size="xs"
            loading={extendingId === row.hold.id}
            // One at a time: each response replaces the list it started from, so a second could undo the first.
            disabled={extendingId !== null}
            onClick={() => handleExtend(row.hold)}
          >
            {text.extend}
          </Button>
        )
      )
    }
    return (
      <Button
        variant="default"
        size="xs"
        onClick={() => {
          setSelected(row)
          open()
        }}
      >
        {row.kind === 'reservation' ? text.cancel : text.leave}
      </Button>
    )
  }

  let content
  if (error) {
    content = (
      <Alert color="red" title={text.loadFailed}>
        {error.message}
      </Alert>
    )
  } else if (!mine) {
    content = (
      <Center py="xl">
        <Loader />
      </Center>
    )
  } else if (toRows(mine).length === 0) {
    content = (
      <>
        <Text c="dimmed">{text.empty}</Text>
        <Anchor component={Link} to="/catalog" mt="sm" display="inline-block">
          {text.toCatalog}
        </Anchor>
      </>
    )
  } else {
    content = (
      <>
        {extendError && (
          <Alert color="red" title={text.extendFailed} mb="md">
            {extendError}
          </Alert>
        )}
        <Table.ScrollContainer minWidth={760}>
          <Table verticalSpacing="md" className={classes.table}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{text.book}</Table.Th>
                <Table.Th>{text.branch}</Table.Th>
                <Table.Th>{text.status}</Table.Th>
                <Table.Th>{text.pickUpBy}</Table.Th>
                <Table.Th>{text.returnBy}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {toRows(mine).map((row) => (
                <Table.Tr key={`${row.kind}-${row.hold.id}`}>
                  <Table.Td>
                    <Link
                      to={`/books/${row.hold.bookId}`}
                      className={classes.book}
                    >
                      <BookCover
                        coverUrl={row.hold.coverUrl}
                        className={classes.cover}
                      />
                      <span className={classes.bookTitle}>
                        {row.hold.title}
                      </span>
                    </Link>
                  </Table.Td>
                  <Table.Td>{row.hold.branchNameLt}</Table.Td>
                  <Table.Td>
                    <StatusBadge row={row} />
                  </Table.Td>
                  <Table.Td>
                    {row.kind === 'reservation' ? (
                      <>
                        {formatPickupDeadline(row.hold.expiresAt)}
                        <CopyCodeTail tail={row.hold.copyCodeTail} />
                      </>
                    ) : (
                      '—'
                    )}
                  </Table.Td>
                  <Table.Td>
                    {row.kind === 'loan' && row.hold.status === 'Active' ? (
                      <>
                        {formatDateTime(row.hold.dueAt)}
                        <Text size="xs" c="dimmed">
                          {text.extensionsLeft(row.hold.extensionsLeft)}
                        </Text>
                      </>
                    ) : (
                      '—'
                    )}
                  </Table.Td>
                  <Table.Td className={classes.actions}>
                    {actionFor(row)}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </>
    )
  }

  return (
    <>
      <Title order={1} mb="xl">
        {text.title}
      </Title>
      {content}
      <MySuggestions />
      <ConfirmHoldModal
        key={selected ? `${selected.kind}-${selected.hold.id}` : undefined}
        opened={opened}
        row={selected}
        onClose={close}
        onDone={handleDone}
        onOutdated={reload}
      />
    </>
  )
}

export default MyBooksPage
