import {
  Alert,
  Button,
  Group,
  Modal,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { lookupIsbn } from '../../api/adminBooks.ts'
import type { WishlistItemInput } from '../../api/adminWishlist.ts'
import BookCover from '../../components/BookCover.tsx'
import { cleanIsbn, isIsbn } from './isbn.ts'
import classes from './AdminPage.module.css'

const text = {
  isbn: 'ISBN',
  isbnHint:
    'Pagal ISBN išsaugant atsisiunčiamas viršelis. Be ISBN knyga rodoma be viršelio.',
  lookup: 'Užpildyti pagal ISBN',
  isbnInvalid: 'ISBN turi būti 10 arba 13 skaitmenų (brūkšneliai nesvarbūs).',
  bookTitle: 'Pavadinimas',
  author: 'Autorius',
  note: 'Pastaba darbuotojams',
  titleRequired: 'Įveskite pavadinimą.',
  authorRequired: 'Įveskite autorių.',
  cancel: 'Atšaukti',
  close: 'Uždaryti',
  failed: 'Nepavyko',
}

type WishlistItemModalProps = {
  opened: boolean
  title: string
  submitLabel: string
  // The form's starting values: empty for a new item, the item for editing, a suggestion's data for adding it.
  initial: WishlistItemInput
  // Throws to keep the modal open with the message.
  onSave: (item: WishlistItemInput) => Promise<void>
  onClose: () => void
}

// Add, edit, and add-from-suggestion all use this. The page keys it per opening, so the form starts fresh.
function WishlistItemModal({
  opened,
  title,
  submitLabel,
  initial,
  onSave,
  onClose,
}: WishlistItemModalProps) {
  const [busy, setBusy] = useState(false)

  return (
    <Modal
      opened={opened}
      onClose={() => !busy && onClose()}
      title={title}
      centered
      size="lg"
      closeButtonProps={{ 'aria-label': text.close, disabled: busy }}
    >
      <WishlistItemForm
        initial={initial}
        submitLabel={submitLabel}
        busy={busy}
        setBusy={setBusy}
        onSave={onSave}
        onCancel={onClose}
      />
    </Modal>
  )
}

type WishlistItemFormProps = {
  initial: WishlistItemInput
  submitLabel: string
  busy: boolean
  setBusy: (busy: boolean) => void
  onSave: (item: WishlistItemInput) => Promise<void>
  onCancel: () => void
}

function WishlistItemForm({
  initial,
  submitLabel,
  busy,
  setBusy,
  onSave,
  onCancel,
}: WishlistItemFormProps) {
  const [isbn, setIsbn] = useState(initial.isbn ?? '')
  const [title, setTitle] = useState(initial.title)
  const [author, setAuthor] = useState(initial.author)
  const [note, setNote] = useState(initial.note ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [lookingUp, setLookingUp] = useState(false)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function clearError(field: string) {
    setErrors((current) => {
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  async function handleLookup() {
    const cleaned = cleanIsbn(isbn)
    if (!isIsbn(cleaned)) {
      setErrors((e) => ({ ...e, isbn: text.isbnInvalid }))
      return
    }
    setLookingUp(true)
    setLookupError(null)
    try {
      const book = await lookupIsbn(cleaned)
      setIsbn(cleaned)
      setTitle(book.title)
      // Google sometimes has no author; keep what staff typed then.
      if (book.author) {
        setAuthor(book.author)
      }
      setCoverUrl(book.coverUrl)
      setErrors({})
    } catch (err) {
      setLookupError((err as Error).message)
    } finally {
      setLookingUp(false)
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const cleaned = cleanIsbn(isbn)
    const found: Record<string, string> = {}
    if (cleaned && !isIsbn(cleaned)) {
      found.isbn = text.isbnInvalid
    }
    if (!title.trim()) {
      found.title = text.titleRequired
    }
    if (!author.trim()) {
      found.author = text.authorRequired
    }
    setErrors(found)
    if (Object.keys(found).length > 0) {
      return
    }

    setBusy(true)
    setError(null)
    try {
      await onSave({
        title: title.trim(),
        author: author.trim(),
        isbn: cleaned || null,
        note: note.trim() || null,
      })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack>
        <Group align="flex-start" wrap="nowrap">
          <Stack flex={1} gap="xs">
            <Group align="flex-end" wrap="nowrap">
              <TextInput
                label={text.isbn}
                flex={1}
                maxLength={20}
                value={isbn}
                error={errors.isbn}
                onChange={(e) => {
                  setIsbn(e.currentTarget.value)
                  clearError('isbn')
                }}
              />
              <Button
                variant="default"
                loading={lookingUp}
                disabled={busy || !isbn.trim()}
                onClick={handleLookup}
              >
                {text.lookup}
              </Button>
            </Group>
            <Text size="xs" c="dimmed">
              {text.isbnHint}
            </Text>
          </Stack>
          {coverUrl && (
            <BookCover coverUrl={coverUrl} className={classes.preview} />
          )}
        </Group>
        {lookupError && (
          <Alert color="yellow" variant="light">
            {lookupError}
          </Alert>
        )}
        {/* Limits match SaveWishlistItemRequest in the backend. */}
        <TextInput
          label={text.bookTitle}
          required
          maxLength={300}
          value={title}
          error={errors.title}
          onChange={(e) => {
            setTitle(e.currentTarget.value)
            clearError('title')
          }}
        />
        <TextInput
          label={text.author}
          required
          maxLength={300}
          value={author}
          error={errors.author}
          onChange={(e) => {
            setAuthor(e.currentTarget.value)
            clearError('author')
          }}
        />
        <Textarea
          label={text.note}
          maxLength={1000}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
        {error && (
          <Alert color="red" title={text.failed}>
            {error}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel} disabled={busy}>
            {text.cancel}
          </Button>
          <Button type="submit" loading={busy} disabled={lookingUp}>
            {submitLabel}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

export default WishlistItemModal
