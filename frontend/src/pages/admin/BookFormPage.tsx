import { useTranslation } from 'react-i18next'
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

const booksTab = '/admin?tab=books'

// /admin/books/new and /admin/books/:id. A new book gets its copies after the first save.
function BookFormPage() {
  const { t } = useTranslation(undefined, { keyPrefix: 'bookFormPage' })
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
      setMessage(t('saved'))
    } else {
      const created = await createBook(input, cover)
      navigate(`/admin/books/${created.id}`, {
        replace: true,
        state: { message: t('created') },
      })
    }
  }

  const backLink = (
    <Anchor component={Link} to={booksTab} size="sm">
      <Group gap={4}>
        <MdArrowBack aria-hidden="true" />
        {t('back')}
      </Group>
    </Anchor>
  )

  const error = bookError ?? categoriesError
  if (error) {
    return (
      <Stack>
        {backLink}
        {error instanceof ApiError && error.status === 404 ? (
          <Title order={1}>{t('notFound')}</Title>
        ) : (
          <Alert color="red" title={t('loadFailed')}>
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
        <Title order={1}>{book ? book.title : t('newTitle')}</Title>
        {book && (
          <Group gap="xs">
            <Button component={Link} to={`/books/${book.id}`} variant="default">
              {t('toCatalog')}
            </Button>
            {book.canDelete && (
              <Button variant="default" color="red" onClick={confirm.open}>
                {t('delete')}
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
          submitLabel={book ? t('save') : t('create')}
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
            title: t('deleteAction.title'),
            body: t('deleteAction.body', { title: book.title }),
            confirmLabel: t('deleteAction.confirmLabel'),
            color: 'red',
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
