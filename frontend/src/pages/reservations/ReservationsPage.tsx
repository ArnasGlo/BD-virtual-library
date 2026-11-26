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
import { getMyReservations } from '../../api/reservations.ts'
import BookCover from '../../components/BookCover.tsx'
import CopyCodeTail from '../../components/CopyCodeTail.tsx'
import { formatPickupDeadline } from '../../components/pickupDeadline.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import ConfirmHoldModal from './ConfirmHoldModal.tsx'
import { toRows, withoutRow } from './holdRows.ts'
import type { HoldRow } from './holdRows.ts'
import classes from './ReservationsPage.module.css'

const text = {
  title: 'Mano rezervacijos',
  loadFailed: 'Nepavyko įkelti rezervacijų',
  empty: 'Neturite rezervacijų ir nelaukiate eilėje.',
  toCatalog: 'Ieškoti knygų kataloge',
  book: 'Knyga',
  branch: 'Padalinys',
  status: 'Būsena',
  pickUpBy: 'Atsiimti iki',
  reserved: 'Rezervuota',
  queued: (position: number) => `Eilėje: ${position}`,
  cancel: 'Atšaukti',
  leave: 'Palikti eilę',
}

function ReservationsPage() {
  const {
    data: mine,
    error,
    setData,
    reload,
  } = useApiData((signal) => getMyReservations(signal), [])
  const [opened, { open, close }] = useDisclosure(false)
  // Kept after closing, so the modal's text doesn't vanish during its fade-out.
  const [selected, setSelected] = useState<HoldRow | null>(null)

  function handleDone(row: HoldRow) {
    if (mine) {
      setData(withoutRow(mine, row))
    }
    close()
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
        <Anchor component={Link} to="/" mt="sm" display="inline-block">
          {text.toCatalog}
        </Anchor>
      </>
    )
  } else {
    content = (
      <Table.ScrollContainer minWidth={640}>
        <Table verticalSpacing="md" className={classes.table}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{text.book}</Table.Th>
              <Table.Th>{text.branch}</Table.Th>
              <Table.Th>{text.status}</Table.Th>
              <Table.Th>{text.pickUpBy}</Table.Th>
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
                    <span className={classes.bookTitle}>{row.hold.title}</span>
                  </Link>
                </Table.Td>
                <Table.Td>{row.hold.branchNameLt}</Table.Td>
                <Table.Td>
                  {row.kind === 'reservation' ? (
                    <Badge color="brand" variant="light">
                      {text.reserved}
                    </Badge>
                  ) : (
                    <Badge color="gray" variant="light">
                      {text.queued(row.hold.position)}
                    </Badge>
                  )}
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
                <Table.Td className={classes.actions}>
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
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    )
  }

  return (
    <>
      <Title order={1} mb="xl">
        {text.title}
      </Title>
      {content}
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

export default ReservationsPage
