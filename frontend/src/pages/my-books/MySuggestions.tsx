import { useTranslation } from 'react-i18next'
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
import { MdLightbulbOutline } from 'react-icons/md'
import { getMySuggestions } from '../../api/suggestions.ts'
import EmptyState from '../../components/EmptyState.tsx'
import { formatDate } from '../../components/formatDateTime.ts'
import StatusBadge from '../../components/StatusBadge.tsx'
import { suggestionStatusLooks } from '../../components/statusLooks.ts'
import { useLabels } from '../../i18n/useLabels.ts'
import SuggestBookModal from '../../components/SuggestBookModal.tsx'
import { useApiData } from '../../hooks/useApiData.ts'
import responsive from '../../components/ResponsiveTable.module.css'
import classes from './MyBooksPage.module.css'

// Its own load, so a failure here doesn't hide your loans and reservations above.
function MySuggestions() {
  const { t } = useTranslation(undefined, { keyPrefix: 'mySuggestions' })
  const labels = useLabels()
  const { data, error, setData } = useApiData(
    (signal) => getMySuggestions(signal),
    [],
  )
  const [opened, { open, close }] = useDisclosure(false)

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
    content = <EmptyState icon={MdLightbulbOutline}>{t('empty')}</EmptyState>
  } else {
    content = (
      <Table.ScrollContainer minWidth={560} className={responsive.container}>
        <Table
          verticalSpacing="md"
          className={`${classes.table} ${responsive.table}`}
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('book')}</Table.Th>
              <Table.Th>{t('suggestedOn')}</Table.Th>
              <Table.Th>{t('status')}</Table.Th>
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
                <Table.Td data-label={t('suggestedOn')}>
                  {formatDate(suggestion.createdAt)}
                </Table.Td>
                <Table.Td>
                  <StatusBadge {...suggestionStatusLooks[suggestion.status]}>
                    {labels.suggestionStatus(suggestion.status)}
                  </StatusBadge>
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
        <Title order={2}>{t('title')}</Title>
        <Button variant="outline" onClick={open}>
          {t('suggest')}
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
