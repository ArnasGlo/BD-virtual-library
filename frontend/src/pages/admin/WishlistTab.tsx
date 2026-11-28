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
import { Link } from 'react-router'
import {
  changeWishlistStatus,
  createWishlistItem,
  deleteWishlistItem,
  getWishlist,
  updateWishlistItem,
} from '../../api/adminWishlist.ts'
import type {
  WishlistItem,
  WishlistItemInput,
} from '../../api/adminWishlist.ts'
import { ApiError } from '../../api/client.ts'
import BookCover from '../../components/BookCover.tsx'
import { formatDate } from '../../components/formatDateTime.ts'
import { wishlistStatusLabels } from '../../components/statusLabels.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import ConfirmActionModal from './ConfirmActionModal.tsx'
import type { ConfirmAction } from './ConfirmActionModal.tsx'
import InLibraryModal from './InLibraryModal.tsx'
import WishlistItemModal from './WishlistItemModal.tsx'
import classes from './AdminPage.module.css'

const text = {
  intro:
    'Knygos, už kurias skaitytojai balsuoja. Pridėta knyga iš karto patenka į šio mėnesio balsavimą. Laimėjusią knygą pažymėkite „Užsakyta“, o atkeliavusią – „Bibliotekoje“.',
  add: 'Pridėti knygą',
  addTitle: 'Nauja pageidaujama knyga',
  editTitle: 'Redaguoti pageidaujamą knygą',
  save: 'Išsaugoti',
  loadFailed: 'Nepavyko įkelti pageidaujamų knygų',
  empty:
    'Sąrašas tuščias. Pridėkite knygą arba įtraukite skaitytojo pasiūlymą.',
  book: 'Knyga',
  status: 'Būsena',
  votes: 'Balsai šį mėnesį',
  added: 'Pridėta',
  edit: 'Redaguoti',
  delete: 'Ištrinti',
  order: 'Užsakyta',
  inLibrary: 'Bibliotekoje',
  toCatalog: 'Žiūrėti kataloge',
  addedMessage: (title: string) => `„${title}“ pridėta prie balsavimo.`,
  savedMessage: (title: string) => `„${title}“ išsaugota.`,
  deleteAction: (title: string): Omit<ConfirmAction, 'run'> => ({
    title: 'Ištrinti knygą?',
    body: `„${title}“ bus pašalinta iš sąrašo. Ištrinti galima tik knygą, už kurią niekas nebalsavo.`,
    confirmLabel: 'Ištrinti',
    color: 'red',
  }),
  orderAction: (title: string): Omit<ConfirmAction, 'run'> => ({
    title: 'Pažymėti užsakyta?',
    body: `„${title}“ bus pažymėta užsakyta. Būsenos atgal pakeisti negalima.`,
    confirmLabel: 'Pažymėti užsakyta',
  }),
}

const emptyItem: WishlistItemInput = {
  title: '',
  author: '',
  isbn: null,
  note: null,
}

type Editing = { item: WishlistItem | null; key: number }

function WishlistTab() {
  const { data, error, setData, reload } = useApiData(
    (signal) => getWishlist(signal),
    [],
  )
  const [message, setMessage] = useState<string | null>(null)
  const [formOpened, form] = useDisclosure(false)
  // Kept after closing, so the modal doesn't change during its fade-out; the key gives each opening a fresh form.
  const [editing, setEditing] = useState<Editing>({ item: null, key: 0 })
  const [confirmOpened, confirm] = useDisclosure(false)
  const [action, setAction] = useState<
    (ConfirmAction & { key: string }) | null
  >(null)
  const [inLibraryOpened, inLibrary] = useDisclosure(false)
  const [inLibraryItem, setInLibraryItem] = useState<WishlistItem | null>(null)

  function openForm(item: WishlistItem | null) {
    setEditing((e) => ({ item, key: e.key + 1 }))
    form.open()
  }

  async function handleSave(input: WishlistItemInput) {
    const item = editing.item
    try {
      if (item) {
        const saved = await updateWishlistItem(item.id, input)
        setData((data ?? []).map((i) => (i.id === saved.id ? saved : i)))
        setMessage(text.savedMessage(saved.title))
      } else {
        const created = await createWishlistItem(input)
        // Newest Proposed item first, as the backend sorts them.
        setData([created, ...(data ?? [])])
        setMessage(text.addedMessage(created.title))
      }
      form.close()
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        reload()
      }
      throw err
    }
  }

  function ask(key: string, confirmAction: ConfirmAction) {
    setAction({ ...confirmAction, key })
    confirm.open()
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
              <Table.Th>{text.book}</Table.Th>
              <Table.Th>{text.status}</Table.Th>
              <Table.Th>{text.votes}</Table.Th>
              <Table.Th>{text.added}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td>
                  <div className={classes.book}>
                    <BookCover
                      coverUrl={item.coverUrl}
                      className={classes.cover}
                    />
                    <div>
                      <Text fw={600}>{item.title}</Text>
                      <Text size="sm" c="dimmed">
                        {item.author}
                      </Text>
                      {item.isbn && (
                        <Text size="xs" c="dimmed">
                          ISBN {item.isbn}
                        </Text>
                      )}
                    </div>
                  </div>
                </Table.Td>
                <Table.Td>
                  <Badge
                    color={wishlistStatusLabels[item.status].color}
                    variant="light"
                  >
                    {wishlistStatusLabels[item.status].label}
                  </Badge>
                  {item.bookId !== null && (
                    <Anchor
                      component={Link}
                      to={`/books/${item.bookId}`}
                      size="sm"
                      display="block"
                      mt={4}
                    >
                      {text.toCatalog}
                    </Anchor>
                  )}
                </Table.Td>
                {/* Only Proposed items are in the open round. */}
                <Table.Td>
                  {item.status === 'Proposed' ? item.votes : '–'}
                </Table.Td>
                <Table.Td>{formatDate(item.createdAt)}</Table.Td>
                <Table.Td>
                  <Group gap="xs" justify="flex-end" wrap="nowrap">
                    {item.status === 'Won' && (
                      <Button
                        size="xs"
                        onClick={() =>
                          ask(`order-${item.id}`, {
                            ...text.orderAction(item.title),
                            run: () => changeWishlistStatus(item.id, 'Ordered'),
                          })
                        }
                      >
                        {text.order}
                      </Button>
                    )}
                    {item.status === 'Ordered' && (
                      <Button
                        size="xs"
                        onClick={() => {
                          setInLibraryItem(item)
                          inLibrary.open()
                        }}
                      >
                        {text.inLibrary}
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="default"
                      onClick={() => openForm(item)}
                    >
                      {text.edit}
                    </Button>
                    {item.canDelete && (
                      <Button
                        size="xs"
                        variant="default"
                        color="red"
                        onClick={() =>
                          ask(`delete-${item.id}`, {
                            ...text.deleteAction(item.title),
                            run: () => deleteWishlistItem(item.id),
                          })
                        }
                      >
                        {text.delete}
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
      <Group justify="space-between" align="flex-start" mb="lg">
        <Text c="dimmed" className={classes.intro}>
          {text.intro}
        </Text>
        <Button onClick={() => openForm(null)}>{text.add}</Button>
      </Group>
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
        key={editing.key}
        opened={formOpened}
        title={editing.item ? text.editTitle : text.addTitle}
        submitLabel={editing.item ? text.save : text.add}
        initial={editing.item ?? emptyItem}
        onSave={handleSave}
        onClose={form.close}
      />
      <ConfirmActionModal
        key={action?.key}
        opened={confirmOpened}
        action={action}
        onClose={confirm.close}
        onDone={() => {
          confirm.close()
          setMessage(null)
          // Status and deletability come from the server (votes, the next status), so the list is reloaded.
          reload()
        }}
        onOutdated={reload}
      />
      {inLibraryItem && (
        <InLibraryModal
          key={inLibraryItem.id}
          opened={inLibraryOpened}
          item={inLibraryItem}
          onClose={inLibrary.close}
          onDone={() => {
            inLibrary.close()
            setMessage(null)
            reload()
          }}
          onOutdated={reload}
        />
      )}
    </>
  )
}

export default WishlistTab
