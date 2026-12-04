import { useTranslation } from 'react-i18next'
import {
  Alert,
  Anchor,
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
import StatusBadge from '../../components/StatusBadge.tsx'
import { wishlistStatusLooks } from '../../components/statusLooks.ts'
import { useLabels } from '../../i18n/useLabels.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import ConfirmActionModal from './ConfirmActionModal.tsx'
import type { ConfirmAction } from './ConfirmActionModal.tsx'
import InLibraryModal from './InLibraryModal.tsx'
import WishlistItemModal from './WishlistItemModal.tsx'
import InfoHint from '../../components/InfoHint.tsx'
import responsive from '../../components/ResponsiveTable.module.css'
import classes from './AdminPage.module.css'

const emptyItem: WishlistItemInput = {
  title: '',
  author: '',
  isbn: null,
  note: null,
}

type Editing = { item: WishlistItem | null; key: number }

function WishlistTab() {
  const { t } = useTranslation(undefined, { keyPrefix: 'wishlistTab' })
  const labels = useLabels()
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
        setMessage(t('savedMessage', { title: saved.title }))
      } else {
        const created = await createWishlistItem(input)
        // Newest Proposed item first, as the backend sorts them.
        setData([created, ...(data ?? [])])
        setMessage(t('addedMessage', { title: created.title }))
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
      <Table.ScrollContainer minWidth={820} className={responsive.container}>
        <Table
          verticalSpacing="md"
          className={`${classes.table} ${responsive.table}`}
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('book')}</Table.Th>
              <Table.Th>{t('status')}</Table.Th>
              <Table.Th>{t('votes')}</Table.Th>
              <Table.Th>{t('added')}</Table.Th>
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
                  <StatusBadge {...wishlistStatusLooks[item.status]}>
                    {labels.wishlistStatus(item.status)}
                  </StatusBadge>
                  {item.bookId !== null && (
                    <Anchor
                      component={Link}
                      to={`/books/${item.bookId}`}
                      size="sm"
                      display="block"
                      mt={4}
                    >
                      {t('toCatalog')}
                    </Anchor>
                  )}
                </Table.Td>
                {/* Only Proposed items are in the open round. */}
                <Table.Td
                  data-label={t('votes')}
                  data-empty={item.status !== 'Proposed' || undefined}
                >
                  {item.status === 'Proposed' ? item.votes : '–'}
                </Table.Td>
                <Table.Td data-label={t('added')}>
                  {formatDate(item.createdAt)}
                </Table.Td>
                <Table.Td>
                  <Group gap="xs" justify="flex-end" wrap="nowrap">
                    {item.status === 'Won' && (
                      <Button
                        size="xs"
                        onClick={() =>
                          ask(`order-${item.id}`, {
                            title: t('orderAction.title'),
                            body: t('orderAction.body', { title: item.title }),
                            confirmLabel: t('orderAction.confirmLabel'),
                            run: () => changeWishlistStatus(item.id, 'Ordered'),
                          })
                        }
                      >
                        {t('order')}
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
                        {t('inLibrary')}
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="default"
                      onClick={() => openForm(item)}
                    >
                      {t('edit')}
                    </Button>
                    {item.canDelete && (
                      <Button
                        size="xs"
                        variant="default"
                        color="red"
                        onClick={() =>
                          ask(`delete-${item.id}`, {
                            title: t('deleteAction.title'),
                            body: t('deleteAction.body', { title: item.title }),
                            confirmLabel: t('deleteAction.confirmLabel'),
                            color: 'red',
                            run: () => deleteWishlistItem(item.id),
                          })
                        }
                      >
                        {t('delete')}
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
      <Group justify="space-between" align="center" mb="lg">
        <InfoHint>{t('intro')}</InfoHint>
        <Button onClick={() => openForm(null)}>{t('add')}</Button>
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
        title={editing.item ? t('editTitle') : t('addTitle')}
        submitLabel={editing.item ? t('save') : t('add')}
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
