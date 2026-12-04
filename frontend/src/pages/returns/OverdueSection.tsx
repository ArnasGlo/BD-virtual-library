import { useTranslation } from 'react-i18next'
import { useLocalized } from '../../i18n/useLocalized.ts'
import {
  Alert,
  Button,
  Center,
  Group,
  Loader,
  Table,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import { getOverdueLoans } from '../../api/loans.ts'
import type { OverdueLoan } from '../../api/loans.ts'
import { formatCopyCode } from '../../components/copyCode.ts'
import { formatDateTime } from '../../components/formatDateTime.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import MarkLostModal from './MarkLostModal.tsx'
import InfoHint from '../../components/InfoHint.tsx'
import responsive from '../../components/ResponsiveTable.module.css'
import classes from './ReturnsPage.module.css'

function OverdueSection() {
  const { t } = useTranslation(undefined, { keyPrefix: 'overdueSection' })
  const localized = useLocalized()
  const { data, error, setData, reload } = useApiData(
    (signal) => getOverdueLoans(signal),
    [],
  )
  const [lostOpened, lost] = useDisclosure(false)
  // Kept after closing, so the modal's text doesn't vanish during its fade-out.
  const [lostRow, setLostRow] = useState<OverdueLoan | null>(null)

  let content
  if (error) {
    content = (
      <Alert color="red" title={t('loadFailed')}>
        {error.message}
      </Alert>
    )
  } else if (!data) {
    content = (
      <Center py="xl">
        <Loader />
      </Center>
    )
  } else if (data.length === 0) {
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
              <Table.Th>{t('dueAt')}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.map((row) => (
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
                <Table.Td data-label={t('dueAt')}>
                  {formatDateTime(row.dueAt)}
                </Table.Td>
                <Table.Td>
                  <Group justify="flex-end">
                    <Button
                      size="xs"
                      variant="default"
                      onClick={() => {
                        setLostRow(row)
                        lost.open()
                      }}
                    >
                      {t('lost')}
                    </Button>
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
    <section>
      <Group gap={4} mt="xl" mb="lg">
        <Title order={2} size="h3">
          {t('title')}
        </Title>
        <InfoHint>{t('intro')}</InfoHint>
      </Group>
      {content}
      <MarkLostModal
        key={lostRow?.loanId}
        opened={lostOpened}
        row={lostRow}
        onClose={lost.close}
        onDone={(row) => {
          setData((data ?? []).filter((d) => d.loanId !== row.loanId))
          lost.close()
        }}
        onOutdated={reload}
      />
    </section>
  )
}

export default OverdueSection
