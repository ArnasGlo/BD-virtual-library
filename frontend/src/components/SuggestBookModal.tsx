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

const text = {
  title: 'Pasiūlyti knygą',
  intro:
    'Trūksta knygos? Bibliotekininkai peržiūri pasiūlymus ir tinkamus įtraukia į balsavimą. Pasiūlymo būseną matysite puslapyje „Mano knygos“.',
  bookTitle: 'Pavadinimas',
  author: 'Autorius',
  linkOrIsbn: 'Nuoroda arba ISBN',
  linkOrIsbnHint: 'Neprivaloma: knygos puslapis internete arba ISBN.',
  note: 'Pastaba',
  notePlaceholder: 'Kodėl šios knygos reikia? (neprivaloma)',
  titleRequired: 'Įveskite knygos pavadinimą.',
  submit: 'Pasiūlyti',
  cancel: 'Atšaukti',
  close: 'Uždaryti',
  failed: 'Nepavyko',
}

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
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={text.title}
      centered
      closeButtonProps={{ 'aria-label': text.close }}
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
      setTitleError(text.titleRequired)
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
          {text.intro}
        </Alert>
        {/* Limits match CreateSuggestionRequest in the backend. */}
        <TextInput
          label={text.bookTitle}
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
          label={text.author}
          maxLength={300}
          value={author}
          onChange={(e) => setAuthor(e.currentTarget.value)}
        />
        <TextInput
          label={text.linkOrIsbn}
          description={text.linkOrIsbnHint}
          maxLength={500}
          value={linkOrIsbn}
          onChange={(e) => setLinkOrIsbn(e.currentTarget.value)}
        />
        <Textarea
          label={text.note}
          placeholder={text.notePlaceholder}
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
          <Button type="submit" loading={busy}>
            {text.submit}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

export default SuggestBookModal
