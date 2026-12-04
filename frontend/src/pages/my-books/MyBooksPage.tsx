import { useTranslation } from 'react-i18next'
import { useLocalized } from '../../i18n/useLocalized.ts'
import {
  Alert,
  Anchor,
  Button,
  Center,
  Loader,
  Table,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { MdLibraryBooks, MdPeople } from 'react-icons/md'
import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../api/client.ts'
import { extendLoan } from '../../api/loans.ts'
import type { MyLoan } from '../../api/loans.ts'
import BookCover from '../../components/BookCover.tsx'
import CopyCodeTail from '../../components/CopyCodeTail.tsx'
import { formatDateTime } from '../../components/formatDateTime.ts'
import EmptyState from '../../components/EmptyState.tsx'
import { getMyHolds } from '../../components/myHolds.ts'
import StatusBadge from '../../components/StatusBadge.tsx'
import { copyStateLooks } from '../../components/statusLooks.ts'
import { formatPickupDeadline } from '../../components/pickupDeadline.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import ConfirmHoldModal from './ConfirmHoldModal.tsx'
import { toRows, withLoan, withoutRow } from './holdRows.ts'
import type { CancellableRow, HoldRow } from './holdRows.ts'
import responsive from '../../components/ResponsiveTable.module.css'
import classes from './MyBooksPage.module.css'
import MySuggestions from './MySuggestions.tsx'

function HoldStatus({ row }: { row: HoldRow }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'myBooksPage' })
  if (row.kind === 'reservation') {
    return (
      <StatusBadge {...copyStateLooks.Reserved}>{t('reserved')}</StatusBadge>
    )
  }
  if (row.kind === 'queue') {
    return (
      <StatusBadge color="gray" icon={MdPeople}>
        {t('queued', { position: row.hold.position })}
      </StatusBadge>
    )
  }
  if (row.hold.status !== 'Active') {
    return (
      <StatusBadge {...copyStateLooks.ReturnPending}>
        {t('returnPending')}
      </StatusBadge>
    )
  }
  return row.hold.isOverdue ? (
    <StatusBadge {...copyStateLooks.Overdue}>{t('overdue')}</StatusBadge>
  ) : (
    // Your own loan in good standing: green, unlike a borrowed copy in the staff list.
    <StatusBadge color="green" icon={copyStateLooks.Borrowed.icon}>
      {t('borrowed')}
    </StatusBadge>
  )
}

// Loans, reservations and queue places in one list: everything you hold, and when each needs you next.
// Below it, the books you suggested for the wishlist and what staff did with them.
function MyBooksPage() {
  const { t } = useTranslation(undefined, { keyPrefix: 'myBooksPage' })
  const localized = useLocalized()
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
            {t('extend')}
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
        {row.kind === 'reservation' ? t('cancel') : t('leave')}
      </Button>
    )
  }

  let content
  if (error) {
    content = (
      <Alert color="red" title={t('loadFailed')}>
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
        <EmptyState icon={MdLibraryBooks}>{t('empty')}</EmptyState>
        <Anchor component={Link} to="/catalog" mt="sm" display="inline-block">
          {t('toCatalog')}
        </Anchor>
      </>
    )
  } else {
    content = (
      <>
        {extendError && (
          <Alert color="red" title={t('extendFailed')} mb="md">
            {extendError}
          </Alert>
        )}
        <Table.ScrollContainer minWidth={760} className={responsive.container}>
          <Table
            verticalSpacing="md"
            className={`${classes.table} ${classes.holds} ${responsive.table}`}
          >
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('book')}</Table.Th>
                <Table.Th>{t('branch')}</Table.Th>
                <Table.Th>{t('status')}</Table.Th>
                <Table.Th>{t('pickUpBy')}</Table.Th>
                <Table.Th>{t('returnBy')}</Table.Th>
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
                  <Table.Td data-label={t('branch')}>
                    {localized(row.hold.branchNameLt, row.hold.branchNameEn)}
                  </Table.Td>
                  <Table.Td className={classes.status}>
                    <HoldStatus row={row} />
                  </Table.Td>
                  <Table.Td
                    data-label={t('pickUpBy')}
                    data-empty={row.kind !== 'reservation' || undefined}
                  >
                    {row.kind === 'reservation' ? (
                      <>
                        {formatPickupDeadline(row.hold.expiresAt)}
                        <CopyCodeTail tail={row.hold.copyCodeTail} />
                      </>
                    ) : (
                      '—'
                    )}
                  </Table.Td>
                  <Table.Td
                    data-label={t('returnBy')}
                    data-empty={
                      !(row.kind === 'loan' && row.hold.status === 'Active') ||
                      undefined
                    }
                  >
                    {row.kind === 'loan' && row.hold.status === 'Active' ? (
                      <>
                        {formatDateTime(row.hold.dueAt)}
                        <Text size="xs" c="dimmed">
                          {t('extensionsLeft', {
                            count: row.hold.extensionsLeft,
                          })}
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
        {t('title')}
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
