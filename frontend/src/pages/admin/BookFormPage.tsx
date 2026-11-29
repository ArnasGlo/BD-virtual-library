import {
  Alert,
  Anchor,
  Button,
  Center,
  Group,
  Loader,
  Paper,
  Stack,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import { MdArrowBack } from 'react-icons/md'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import {
  createBook,
  deleteBook,
  getAdminBook,
  updateBook,
} from '../../api/adminBooks.ts'
import type { BookInput, CoverSource } from '../../api/adminBooks.ts'
import { getCategories } from '../../api/categories.ts'
import { ApiError } from '../../api/client.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import BookForm from './BookForm.tsx'
import ConfirmActionModal from './ConfirmActionModal.tsx'
import CopiesSection from './CopiesSection.tsx'

const text = {
  back: 'Atgal į knygų sąrašą',
  newTitle: 'Nauja knyga',
  create: 'Sukurti knygą',
  save: 'Išsaugoti',
  toCatalog: 'Žiūrėti kataloge',
  delete: 'Ištrinti knygą',
  created: 'Knyga sukurta. Dabar pridėkite jos egzempliorių.',
  saved: 'Pakeitimai išsaugoti.',
  loadFailed: 'Nepavyko įkelti knygos',
  notFound: 'Knyga nerasta',
  deleteAction: (title: string) => ({
    title: 'Ištrinti knygą?',
    body: `„${title}“ bus pašalinta iš katalogo. Ištrinti galima tik knygą be egzempliorių.`,
    confirmLabel: 'Ištrinti',
    color: 'red',
  }),
}

const booksTab = '/admin?tab=books'

// /admin/books/new and /admin/books/:id. A new book gets its copies after the first save.
function BookFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const bookId = id ? Number(id) : null
  const { data: categories, error: categoriesError } = useApiData(
    (signal) => getCategories(signal),
    [],
  )
  const {
    data: book,
    error: bookError,
    setData: setBook,
    reload: reloadBook,
  } = useApiData(
    (signal) =>
      bookId === null ? Promise.resolve(null) : getAdminBook(bookId, signal),
    [bookId],
  )
  // A book just created lands here with its message from the save.
  const [message, setMessage] = useState<string | null>(
    (location.state as { message?: string } | null)?.message ?? null,
  )
  const [formKey, setFormKey] = useState(0)
  const [confirmOpened, confirm] = useDisclosure(false)

  async function handleSave(input: BookInput, cover: CoverSource) {
    if (book) {
      const saved = await updateBook(book.id, input, cover)
      setBook(saved)
      // Starts the form from the saved values, e.g. "keep" for a cover just uploaded.
      setFormKey((k) => k + 1)
      setMessage(text.saved)
    } else {
      const created = await createBook(input, cover)
      navigate(`/admin/books/${created.id}`, {
        replace: true,
        state: { message: text.created },
      })
    }
  }

  const backLink = (
    <Anchor component={Link} to={booksTab} size="sm">
      <Group gap={4}>
        <MdArrowBack aria-hidden="true" />
        {text.back}
      </Group>
    </Anchor>
  )

  const error = bookError ?? categoriesError
  if (error) {
    return (
      <Stack>
        {backLink}
        {error instanceof ApiError && error.status === 404 ? (
          <Title order={1}>{text.notFound}</Title>
        ) : (
          <Alert color="red" title={text.loadFailed}>
            {error.message}
          </Alert>
        )}
      </Stack>
    )
  }
  if (!categories || book === undefined) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    )
  }

  return (
    <Stack gap="lg">
      {backLink}
      <Group justify="space-between" align="flex-start">
        <Title order={1}>{book ? book.title : text.newTitle}</Title>
        {book && (
          <Group gap="xs">
            <Button component={Link} to={`/books/${book.id}`} variant="default">
              {text.toCatalog}
            </Button>
            {book.canDelete && (
              <Button variant="default" color="red" onClick={confirm.open}>
                {text.delete}
              </Button>
            )}
          </Group>
        )}
      </Group>
      {message && (
        <Alert color="green" withCloseButton onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}
      <Paper withBorder p="lg" radius="md">
        <BookForm
          key={`${book?.id ?? 'new'}-${formKey}`}
          book={book}
          categories={categories}
          submitLabel={book ? text.save : text.create}
          onSave={handleSave}
        />
      </Paper>
      {book && (
        <Paper withBorder p="lg" radius="md">
          <CopiesSection bookId={book.id} onChanged={reloadBook} />
        </Paper>
      )}
      {book && (
        <ConfirmActionModal
          opened={confirmOpened}
          action={{
            ...text.deleteAction(book.title),
            run: () => deleteBook(book.id),
          }}
          onClose={confirm.close}
          onDone={() => navigate(booksTab)}
          onOutdated={reloadBook}
        />
      )}
    </Stack>
  )
}

export default BookFormPage
