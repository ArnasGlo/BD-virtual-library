import { useTranslation } from 'react-i18next'
import {
  Alert,
  Button,
  Group,
  Modal,
  Stack,
  Textarea,
  TextInput,
} from '@mantine/core'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { createSuggestion } from '../api/suggestions.ts'
import type { Suggestion } from '../api/suggestions.ts'

type SuggestBookModalProps = {
  opened: boolean
  onClose: () => void
  onSuggested: (suggestion: Suggestion) => void
}

// Used on the voting page and on "Mano knygos". The form is its own component inside the modal, so it starts
// empty every time the modal opens.
function SuggestBookModal({
  opened,
  onClose,
  onSuggested,
}: SuggestBookModalProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'suggestBookModal' })
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t('title')}
      centered
      closeButtonProps={{ 'aria-label': t('close') }}
    >
      <SuggestBookForm onCancel={onClose} onSuggested={onSuggested} />
    </Modal>
  )
}

type SuggestBookFormProps = {
  onCancel: () => void
  onSuggested: (suggestion: Suggestion) => void
}

function SuggestBookForm({ onCancel, onSuggested }: SuggestBookFormProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'suggestBookModal' })
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [linkOrIsbn, setLinkOrIsbn] = useState('')
  const [note, setNote] = useState('')
  const [titleError, setTitleError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) {
      setTitleError(t('titleRequired'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const suggestion = await createSuggestion({
        title: title.trim(),
        author: author.trim() || null,
        linkOrIsbn: linkOrIsbn.trim() || null,
        note: note.trim() || null,
      })
      onSuggested(suggestion)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack>
        <Alert variant="light" color="brand">
          {t('intro')}
        </Alert>
        {/* Limits match CreateSuggestionRequest in the backend. */}
        <TextInput
          label={t('bookTitle')}
          required
          maxLength={300}
          value={title}
          error={titleError}
          onChange={(e) => {
            setTitle(e.currentTarget.value)
            setTitleError(null)
          }}
        />
        <TextInput
          label={t('author')}
          maxLength={300}
          value={author}
          onChange={(e) => setAuthor(e.currentTarget.value)}
        />
        <TextInput
          label={t('linkOrIsbn')}
          description={t('linkOrIsbnHint')}
          maxLength={500}
          value={linkOrIsbn}
          onChange={(e) => setLinkOrIsbn(e.currentTarget.value)}
        />
        <Textarea
          label={t('note')}
          placeholder={t('notePlaceholder')}
          maxLength={1000}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
        {error && (
          <Alert color="red" title={t('failed')}>
            {error}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel} disabled={busy}>
            {t('cancel')}
          </Button>
          <Button type="submit" loading={busy}>
            {t('submit')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

export default SuggestBookModal
