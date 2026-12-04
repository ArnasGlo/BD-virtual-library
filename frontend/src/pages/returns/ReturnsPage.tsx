import { useTranslation } from 'react-i18next'
import { useLocalized } from '../../i18n/useLocalized.ts'
import {
  Alert,
  Button,
  Center,
  Group,
  Loader,
  Paper,
  Table,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import { MdQrCodeScanner, MdWarning } from 'react-icons/md'
import { ApiError } from '../../api/client.ts'
import { confirmReturn, getPendingReturns } from '../../api/loans.ts'
import type { PendingReturn } from '../../api/loans.ts'
import QrScanner from '../../components/QrScanner.tsx'
import StatusBadge from '../../components/StatusBadge.tsx'
import { formatCopyCode } from '../../components/copyCode.ts'
import { formatDateTime } from '../../components/formatDateTime.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import MarkLostModal from './MarkLostModal.tsx'
import OverdueSection from './OverdueSection.tsx'
import InfoHint from '../../components/InfoHint.tsx'
import responsive from '../../components/ResponsiveTable.module.css'
import classes from './ReturnsPage.module.css'

// Staff page: confirm returns by scanning the book, or from the list; mark a mismatch or an overdue loan lost.
function ReturnsPage() {
  const { t } = useTranslation(undefined, { keyPrefix: 'returnsPage' })
  const localized = useLocalized()
  const {
    data: pending,
    error: loadError,
    setData,
    reload,
  } = useApiData((signal) => getPendingReturns(signal), [])
  const [scanning, { toggle: toggleScanner }] = useDisclosure(false)
  // One confirmation at a time, from the scanner or a row button.
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lostOpened, { open: openLost, close: closeLost }] =
    useDisclosure(false)
  // Kept after closing, so the modal's text doesn't vanish during its fade-out.
  const [lostRow, setLostRow] = useState<PendingReturn | null>(null)

  function withoutLoan(loanId: number) {
    if (pending) {
      setData(pending.filter((p) => p.loanId !== loanId))
    }
  }

  async function handleConfirm(code: string) {
    setBusy(true)
    setMessage(null)
    setError(null)
    try {
      await confirmReturn(code)
      const row = pending?.find((p) => p.code === code)
      setMessage(
        row ? t('confirmed', { title: row.title }) : t('confirmedUnknown'),
      )
      if (row) {
        withoutLoan(row.loanId)
      }
    } catch (err) {
      setError((err as Error).message)
      // Someone else confirmed it, or the list is out of date: show what the server has now.
      if (err instanceof ApiError && err.status === 409) {
        reload()
      }
    } finally {
      setBusy(false)
    }
  }

  let content
  if (loadError) {
    content = (
      <Alert color="red" title={t('loadFailed')}>
        {loadError.message}
      </Alert>
    )
  } else if (!pending) {
    content = (
      <Center py="xl">
        <Loader />
      </Center>
    )
  } else if (pending.length === 0) {
    content = <Text c="dimmed">{t('empty')}</Text>
  } else {
    content = (
      <Table.ScrollContainer minWidth={760} className={responsive.container}>
        <Table
          verticalSpacing="md"
          className={`${classes.table} ${responsive.table}`}
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('book')}</Table.Th>
              <Table.Th>{t('code')}</Table.Th>
              <Table.Th>{t('reader')}</Table.Th>
              <Table.Th>{t('branch')}</Table.Th>
              <Table.Th>{t('returnedAt')}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {pending.map((row) => (
              <Table.Tr key={row.loanId}>
                <Table.Td>
                  <span className={classes.bookTitle}>{row.title}</span>
                </Table.Td>
                <Table.Td className={classes.code} data-label={t('code')}>
                  {formatCopyCode(row.code)}
                </Table.Td>
                <Table.Td data-label={t('reader')}>{row.readerName}</Table.Td>
                <Table.Td data-label={t('branch')}>
                  {localized(row.branchNameLt, row.branchNameEn)}
                </Table.Td>
                <Table.Td data-label={t('returnedAt')}>
                  {formatDateTime(row.returnedAt)}
                  {row.isMismatch && (
                    <StatusBadge
                      color="red"
                      icon={MdWarning}
                      className={classes.mismatch}
                    >
                      {t('mismatch')}
                    </StatusBadge>
                  )}
                </Table.Td>
                <Table.Td>
                  <Group gap="xs" justify="flex-end" wrap="nowrap">
                    <Button
                      size="xs"
                      disabled={busy}
                      onClick={() => handleConfirm(row.code)}
                    >
                      {t('confirm')}
                    </Button>
                    {row.isMismatch && (
                      <Button
                        size="xs"
                        variant="default"
                        disabled={busy}
                        onClick={() => {
                          setLostRow(row)
                          openLost()
                        }}
                      >
                        {t('lost')}
                      </Button>
                    )}
                  </Group>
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
      <Group gap={4} mb="lg">
        <Title order={1}>{t('title')}</Title>
        <InfoHint>{t('intro')}</InfoHint>
      </Group>
      <Button
        leftSection={<MdQrCodeScanner size={18} aria-hidden="true" />}
        variant={scanning ? 'default' : 'filled'}
        onClick={toggleScanner}
        mb="lg"
      >
        {scanning ? t('closeScanner') : t('scan')}
      </Button>
      {scanning && (
        <Paper
          withBorder
          radius="md"
          p="lg"
          mb="lg"
          className={classes.scanner}
        >
          <QrScanner onCode={handleConfirm} busy={busy} />
        </Paper>
      )}
      {message && (
        <Alert color="green" mb="lg">
          {message}
        </Alert>
      )}
      {error && (
        <Alert color="red" title={t('failed')} mb="lg">
          {error}
        </Alert>
      )}
      {content}
      <MarkLostModal
        key={lostRow?.loanId}
        opened={lostOpened}
        row={lostRow}
        onClose={closeLost}
        onDone={(row) => {
          withoutLoan(row.loanId)
          closeLost()
        }}
        onOutdated={reload}
      />
      <OverdueSection />
    </>
  )
}

export default ReturnsPage
