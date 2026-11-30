import { useTranslation } from 'react-i18next'
import {
  Alert,
  Button,
  Center,
  Group,
  Loader,
  Modal,
  Radio,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'
import { changeWishlistStatus } from '../../api/adminWishlist.ts'
import type { WishlistItem } from '../../api/adminWishlist.ts'
import { getBooks } from '../../api/books.ts'
import { ApiError } from '../../api/client.ts'
import { useApiData } from '../../hooks/useApiData.ts'

const resultCount = 10

type InLibraryModalProps = {
  opened: boolean
  item: WishlistItem | null
  onClose: () => void
  onDone: () => void
  onOutdated: () => void
}

// The page keys this per item, so the search starts from that item's title.
function InLibraryModal({
  opened,
  item,
  onClose,
  onDone,
  onOutdated,
}: InLibraryModalProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'inLibraryModal' })
  const [search, setSearch] = useState(item?.title ?? '')
  const [debouncedSearch] = useDebouncedValue(search.trim(), 300)
  const { data: books, error: loadError } = useApiData(
    (signal) =>
      getBooks({ search: debouncedSearch, pageSize: resultCount }, signal),
    [debouncedSearch],
  )
  const [bookId, setBookId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleClose() {
    if (!busy) {
      onClose()
    }
  }

  async function handleConfirm(item: WishlistItem, bookId: number) {
    setBusy(true)
    setError(null)
    try {
      await changeWishlistStatus(item.id, 'InLibrary', bookId)
      setBusy(false)
      onDone()
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
      if (
        err instanceof ApiError &&
        (err.status === 404 || err.status === 409)
      ) {
        onOutdated()
      }
    }
  }

  let results
  if (loadError) {
    results = (
      <Alert color="red" title={t('loadFailed')}>
        {loadError.message}
      </Alert>
    )
  } else if (!books) {
    results = (
      <Center py="md">
        <Loader size="sm" />
      </Center>
    )
  } else if (books.items.length === 0) {
    results = <Text c="dimmed">{t('noBooks')}</Text>
  } else {
    results = (
      <Radio.Group value={bookId} onChange={setBookId}>
        <Stack gap="xs">
          {books.items.map((book) => (
            <Radio
              key={book.id}
              value={String(book.id)}
              label={`${book.title} – ${book.author}`}
            />
          ))}
        </Stack>
      </Radio.Group>
    )
  }

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={t('title')}
      centered
      size="lg"
      closeButtonProps={{ 'aria-label': t('close'), disabled: busy }}
    >
      {item && (
        <Stack>
          <Text size="sm">{t('intro', { title: item.title })}</Text>
          <TextInput
            label={t('search')}
            value={search}
            onChange={(e) => {
              setSearch(e.currentTarget.value)
              setBookId(null)
            }}
          />
          {results}
          {error && (
            <Alert color="red" title={t('failed')}>
              {error}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={handleClose} disabled={busy}>
              {t('back')}
            </Button>
            <Button
              loading={busy}
              disabled={bookId === null}
              onClick={() => handleConfirm(item, Number(bookId))}
            >
              {t('confirm')}
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  )
}

export default InLibraryModal
