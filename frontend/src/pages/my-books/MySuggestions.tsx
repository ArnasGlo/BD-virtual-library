import {
  Alert,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Table,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { getMySuggestions } from '../../api/suggestions.ts'
import type { SuggestionStatus } from '../../api/suggestions.ts'
import { formatDate } from '../../components/formatDateTime.ts'
import SuggestBookModal from '../../components/SuggestBookModal.tsx'
import { useApiData } from '../../hooks/useApiData.ts'
import classes from './MyBooksPage.module.css'

const text = {
  title: 'Mano pasiūlymai',
  suggest: 'Pasiūlyti knygą',
  loadFailed: 'Nepavyko įkelti pasiūlymų',
  empty:
    'Dar nieko nepasiūlėte. Trūksta knygos? Pasiūlykite ją: bibliotekininkai gali ją įtraukti į balsavimą.',
  book: 'Knyga',
  suggestedOn: 'Pasiūlyta',
  status: 'Būsena',
}

const statusLabels: Record<SuggestionStatus, { label: string; color: string }> =
  {
    New: { label: 'Naujas', color: 'gray' },
    AddedToWishlist: { label: 'Įtrauktas į sąrašą', color: 'green' },
    Dismissed: { label: 'Atmestas', color: 'red' },
  }

// Its own load, so a failure here doesn't hide your loans and reservations above.
function MySuggestions() {
  const { data, error, setData } = useApiData(
    (signal) => getMySuggestions(signal),
    [],
  )
  const [opened, { open, close }] = useDisclosure(false)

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
      <Table.ScrollContainer minWidth={560}>
        <Table verticalSpacing="md" className={classes.table}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{text.book}</Table.Th>
              <Table.Th>{text.suggestedOn}</Table.Th>
              <Table.Th>{text.status}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.map((suggestion) => (
              <Table.Tr key={suggestion.id}>
                <Table.Td>
                  <span className={classes.bookTitle}>{suggestion.title}</span>
                  {suggestion.author && (
                    <Text size="sm" c="dimmed">
                      {suggestion.author}
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>{formatDate(suggestion.createdAt)}</Table.Td>
                <Table.Td>
                  <Badge
                    color={statusLabels[suggestion.status].color}
                    variant="light"
                  >
                    {statusLabels[suggestion.status].label}
                  </Badge>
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
      <Group justify="space-between" mt={48} mb="md">
        <Title order={2}>{text.title}</Title>
        <Button variant="outline" onClick={open}>
          {text.suggest}
        </Button>
      </Group>
      {content}
      <SuggestBookModal
        opened={opened}
        onClose={close}
        onSuggested={(suggestion) => {
          // Newest first, as the backend lists them.
          setData([suggestion, ...(data ?? [])])
          close()
        }}
      />
    </section>
  )
}

export default MySuggestions
