import {
  Alert,
  Anchor,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Table,
  Text,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import type { WishlistItemInput } from '../../api/adminWishlist.ts'
import { ApiError } from '../../api/client.ts'
import {
  addSuggestionToWishlist,
  dismissSuggestion,
  getAllSuggestions,
} from '../../api/suggestions.ts'
import type { Suggestion } from '../../api/suggestions.ts'
import { formatDate } from '../../components/formatDateTime.ts'
import { suggestionStatusLabels } from '../../components/statusLabels.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import ConfirmActionModal from './ConfirmActionModal.tsx'
import type { ConfirmAction } from './ConfirmActionModal.tsx'
import { isbnFrom } from './isbn.ts'
import WishlistItemModal from './WishlistItemModal.tsx'
import classes from './AdminPage.module.css'

const text = {
  intro:
    'Skaitytojų pasiūlytos knygos. Tinkamą įtraukite į balsavimą (formą galite pataisyti, pvz., įrašyti ISBN viršeliui), netinkamą atmeskite. Skaitytojas būseną mato puslapyje „Mano knygos“.',
  loadFailed: 'Nepavyko įkelti pasiūlymų',
  empty: 'Pasiūlymų dar nėra.',
  suggestion: 'Pasiūlymas',
  suggestedBy: 'Pasiūlė',
  suggestedOn: 'Pateikta',
  status: 'Būsena',
  add: 'Įtraukti į balsavimą',
  addTitle: 'Įtraukti pasiūlymą į balsavimą',
  dismiss: 'Atmesti',
  addedMessage: (title: string) => `„${title}“ įtraukta į balsavimą.`,
  dismissAction: (title: string): Omit<ConfirmAction, 'run'> => ({
    title: 'Atmesti pasiūlymą?',
    body: `Pasiūlymas „${title}“ bus atmestas. Skaitytojas matys būseną „Atmestas“.`,
    confirmLabel: 'Atmesti',
    color: 'red',
  }),
}

// Only web links become links: the field is free text from a reader.
function isWebLink(value: string) {
  return /^https?:\/\//i.test(value)
}

type Adding = { suggestion: Suggestion | null; key: number }

function SuggestionsTab() {
  const { data, error, setData, reload } = useApiData(
    (signal) => getAllSuggestions(signal),
    [],
  )
  const [message, setMessage] = useState<string | null>(null)
  const [formOpened, form] = useDisclosure(false)
  // Kept after closing, so the modal doesn't change during its fade-out; the key gives each opening a fresh form.
  const [adding, setAdding] = useState<Adding>({ suggestion: null, key: 0 })
  const [confirmOpened, confirm] = useDisclosure(false)
  const [dismissing, setDismissing] = useState<Suggestion | null>(null)

  function withStatus(id: number, status: Suggestion['status']) {
    setData((data ?? []).map((s) => (s.id === id ? { ...s, status } : s)))
  }

  async function handleAdd(input: WishlistItemInput) {
    const suggestion = adding.suggestion
    if (!suggestion) {
      return
    }
    try {
      const created = await addSuggestionToWishlist(suggestion.id, input)
      withStatus(suggestion.id, 'AddedToWishlist')
      setMessage(text.addedMessage(created.title))
      form.close()
    } catch (err) {
      // Another librarian reviewed it meanwhile: show the list as it is now.
      if (
        err instanceof ApiError &&
        (err.status === 404 || err.status === 409)
      ) {
        reload()
      }
      throw err
    }
  }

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
      <Table.ScrollContainer minWidth={820}>
        <Table verticalSpacing="md" className={classes.table}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{text.suggestion}</Table.Th>
              <Table.Th>{text.suggestedBy}</Table.Th>
              <Table.Th>{text.suggestedOn}</Table.Th>
              <Table.Th>{text.status}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.map((suggestion) => (
              <Table.Tr key={suggestion.id}>
                <Table.Td className={classes.suggestion}>
                  <Text fw={600}>{suggestion.title}</Text>
                  {suggestion.author && (
                    <Text size="sm" c="dimmed">
                      {suggestion.author}
                    </Text>
                  )}
                  {suggestion.linkOrIsbn &&
                    (isWebLink(suggestion.linkOrIsbn) ? (
                      <Anchor
                        href={suggestion.linkOrIsbn}
                        target="_blank"
                        rel="noopener noreferrer"
                        size="sm"
                        className={classes.link}
                      >
                        {suggestion.linkOrIsbn}
                      </Anchor>
                    ) : (
                      <Text size="sm" c="dimmed">
                        {suggestion.linkOrIsbn}
                      </Text>
                    ))}
                  {suggestion.note && (
                    <Text size="sm" fs="italic" mt={4}>
                      „{suggestion.note}“
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>{suggestion.suggestedBy}</Table.Td>
                <Table.Td>{formatDate(suggestion.createdAt)}</Table.Td>
                <Table.Td>
                  <Badge
                    color={suggestionStatusLabels[suggestion.status].color}
                    variant="light"
                  >
                    {suggestionStatusLabels[suggestion.status].label}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  {/* Reviewed once: a reviewed suggestion only shows its status. */}
                  {suggestion.status === 'New' && (
                    <Group gap="xs" justify="flex-end" wrap="nowrap">
                      <Button
                        size="xs"
                        onClick={() => {
                          setAdding((a) => ({ suggestion, key: a.key + 1 }))
                          form.open()
                        }}
                      >
                        {text.add}
                      </Button>
                      <Button
                        size="xs"
                        variant="default"
                        color="red"
                        onClick={() => {
                          setDismissing(suggestion)
                          confirm.open()
                        }}
                      >
                        {text.dismiss}
                      </Button>
                    </Group>
                  )}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    )
  }

  const suggestion = adding.suggestion
  return (
    <>
      <Text c="dimmed" mb="lg" className={classes.intro}>
        {text.intro}
      </Text>
      {message && (
        <Alert
          color="green"
          mb="lg"
          withCloseButton
          onClose={() => setMessage(null)}
        >
          {message}
        </Alert>
      )}
      {content}
      <WishlistItemModal
        key={adding.key}
        opened={formOpened}
        title={text.addTitle}
        submitLabel={text.add}
        initial={{
          title: suggestion?.title ?? '',
          author: suggestion?.author ?? '',
          isbn: isbnFrom(suggestion?.linkOrIsbn ?? null),
          note: suggestion?.note ?? null,
        }}
        onSave={handleAdd}
        onClose={form.close}
      />
      <ConfirmActionModal
        key={dismissing?.id}
        opened={confirmOpened}
        action={
          dismissing && {
            ...text.dismissAction(dismissing.title),
            run: () => dismissSuggestion(dismissing.id),
          }
        }
        onClose={confirm.close}
        onDone={() => {
          if (dismissing) {
            withStatus(dismissing.id, 'Dismissed')
          }
          setMessage(null)
          confirm.close()
        }}
        onOutdated={reload}
      />
    </>
  )
}

export default SuggestionsTab
