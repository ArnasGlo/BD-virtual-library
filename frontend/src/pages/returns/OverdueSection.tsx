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
import classes from './ReturnsPage.module.css'

const text = {
  title: 'Vėluojančios knygos',
  intro:
    'Paskolos, kurių terminas praėjo, o knyga negrąžinta. Jei skaitytojas knygos nebegrąžins, pažymėkite ją prarasta: paskola bus uždaryta, o skaitytojas vėl galės imti knygų.',
  loadFailed: 'Nepavyko įkelti vėluojančių paskolų',
  empty: 'Vėluojančių paskolų nėra.',
  book: 'Knyga',
  code: 'Kodas',
  reader: 'Skaitytojas',
  branch: 'Padalinys',
  dueAt: 'Turėjo grąžinti',
  lost: 'Pažymėti prarasta',
}

function OverdueSection() {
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
      <Alert color="red" title={text.loadFailed}>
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
    content = <Text c="dimmed">{text.empty}</Text>
  } else {
    content = (
      <Table.ScrollContainer minWidth={760}>
        <Table verticalSpacing="md" className={classes.table}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{text.book}</Table.Th>
              <Table.Th>{text.code}</Table.Th>
              <Table.Th>{text.reader}</Table.Th>
              <Table.Th>{text.branch}</Table.Th>
              <Table.Th>{text.dueAt}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.map((row) => (
              <Table.Tr key={row.loanId}>
                <Table.Td>
                  <span className={classes.bookTitle}>{row.title}</span>
                </Table.Td>
                <Table.Td className={classes.code}>
                  {formatCopyCode(row.code)}
                </Table.Td>
                <Table.Td>{row.readerName}</Table.Td>
                <Table.Td>{row.branchNameLt}</Table.Td>
                <Table.Td>{formatDateTime(row.dueAt)}</Table.Td>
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
                      {text.lost}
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
      <Title order={2} size="h3" mt="xl" mb="sm">
        {text.title}
      </Title>
      <Text c="dimmed" mb="lg" className={classes.intro}>
        {text.intro}
      </Text>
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
