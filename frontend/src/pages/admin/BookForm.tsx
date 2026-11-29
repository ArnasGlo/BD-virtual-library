import {
  Alert,
  Button,
  FileInput,
  Group,
  NumberInput,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { lookupIsbn } from '../../api/adminBooks.ts'
import type { AdminBook, BookInput, CoverSource } from '../../api/adminBooks.ts'
import type { BookLanguage } from '../../api/books.ts'
import type { Category } from '../../api/categories.ts'
import BookCover from '../../components/BookCover.tsx'
import { languageLabels } from '../../components/languageLabels.ts'
import { cleanIsbn, isIsbn } from './isbn.ts'
import classes from './AdminPage.module.css'

// Same limit and types as the backend (GoogleBooksClient.MaxCoverBytes, ImageType).
const maxCoverBytes = 2 * 1024 * 1024
const coverTypes = ['image/jpeg', 'image/png', 'image/webp']

const text = {
  isbn: 'ISBN',
  lookup: 'Užpildyti pagal ISBN',
  isbnInvalid: 'ISBN turi būti 10 arba 13 skaitmenų (brūkšneliai nesvarbūs).',
  bookTitle: 'Pavadinimas',
  author: 'Autorius',
  year: 'Leidimo metai',
  language: 'Kalba',
  category: 'Kategorija',
  description: 'Aprašymas',
  cover: 'Viršelis',
  coverKeep: 'Palikti dabartinį',
  coverIsbn: 'Iš Google Books',
  coverFile: 'Įkelti failą',
  coverUrl: 'Nuoroda',
  coverIsbnHint:
    'Išsaugant viršelis atsisiunčiamas iš Google Books pagal ISBN ir laikomas sistemoje.',
  coverFileLabel: 'Paveikslėlis (JPG, PNG arba WebP, iki 2 MB)',
  coverUrlLabel: 'Viršelio nuoroda (https://…)',
  titleRequired: 'Įveskite pavadinimą.',
  authorRequired: 'Įveskite autorių.',
  yearInvalid: 'Metai turi būti tarp 1000 ir 2100.',
  categoryRequired: 'Pasirinkite kategoriją.',
  coverIsbnNeeded: 'Viršeliui iš Google Books reikia ISBN.',
  coverFileNeeded: 'Pasirinkite paveikslėlį.',
  coverFileInvalid: 'Paveikslėlis turi būti JPG, PNG arba WebP, iki 2 MB.',
  coverUrlInvalid: 'Nuoroda turi prasidėti https://.',
  failed: 'Nepavyko',
}

type CoverKind = CoverSource['kind']

const languages: BookLanguage[] = ['Lt', 'En', 'Other']

type BookFormProps = {
  // The book being edited; null for a new one.
  book: AdminBook | null
  categories: Category[]
  submitLabel: string
  // Throws to keep the form with the message.
  onSave: (input: BookInput, cover: CoverSource) => Promise<void>
}

// The page keys it per book, so the fields start from the saved values.
function BookForm({ book, categories, submitLabel, onSave }: BookFormProps) {
  const [isbn, setIsbn] = useState(book?.isbn ?? '')
  const [title, setTitle] = useState(book?.title ?? '')
  const [author, setAuthor] = useState(book?.author ?? '')
  const [year, setYear] = useState<number | string>(book?.year ?? '')
  const [language, setLanguage] = useState<BookLanguage>(book?.language ?? 'Lt')
  const [categoryId, setCategoryId] = useState<string | null>(
    book ? String(book.categoryId) : null,
  )
  const [description, setDescription] = useState(book?.description ?? '')
  const [coverKind, setCoverKind] = useState<CoverKind>(book ? 'keep' : 'isbn')
  // An outside link is shown for editing; a stored image's own link is not something to edit.
  const [coverUrl, setCoverUrl] = useState(
    book && !book.coverStored ? book.coverUrl : '',
  )
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [filePreview, setFilePreview] = useState<string | null>(null)
  const [googlePreview, setGooglePreview] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [lookingUp, setLookingUp] = useState(false)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function clearError(field: string) {
    setErrors((current) => {
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function handleFile(file: File | null) {
    if (filePreview) {
      URL.revokeObjectURL(filePreview)
    }
    setCoverFile(file)
    setFilePreview(file ? URL.createObjectURL(file) : null)
    clearError('cover')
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
      const found = await lookupIsbn(cleaned)
      setIsbn(cleaned)
      setTitle(found.title)
      // Google sometimes has no author or year; keep what staff typed then.
      if (found.author) {
        setAuthor(found.author)
      }
      if (found.year) {
        setYear(found.year)
      }
      setGooglePreview(found.coverUrl)
      if (found.coverUrl) {
        setCoverKind('isbn')
      }
      setErrors({})
    } catch (err) {
      setLookupError((err as Error).message)
    } finally {
      setLookingUp(false)
    }
  }

  function validate(cleanedIsbn: string) {
    const found: Record<string, string> = {}
    if (cleanedIsbn && !isIsbn(cleanedIsbn)) {
      found.isbn = text.isbnInvalid
    }
    if (!title.trim()) {
      found.title = text.titleRequired
    }
    if (!author.trim()) {
      found.author = text.authorRequired
    }
    if (year !== '' && (Number(year) < 1000 || Number(year) > 2100)) {
      found.year = text.yearInvalid
    }
    if (!categoryId) {
      found.category = text.categoryRequired
    }
    if (coverKind === 'isbn' && !isIsbn(cleanedIsbn)) {
      found.cover = text.coverIsbnNeeded
    } else if (coverKind === 'file' && !coverFile) {
      found.cover = text.coverFileNeeded
    } else if (
      coverKind === 'file' &&
      coverFile &&
      (coverFile.size > maxCoverBytes || !coverTypes.includes(coverFile.type))
    ) {
      found.cover = text.coverFileInvalid
    } else if (coverKind === 'url' && !coverUrl.trim().startsWith('https://')) {
      found.cover = text.coverUrlInvalid
    }
    return found
  }

  function coverSource(): CoverSource {
    switch (coverKind) {
      case 'file':
        return { kind: 'file', file: coverFile! }
      case 'url':
        return { kind: 'url', url: coverUrl.trim() }
      default:
        return { kind: coverKind }
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const cleanedIsbn = cleanIsbn(isbn)
    const found = validate(cleanedIsbn)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      return
    }

    setBusy(true)
    setError(null)
    try {
      await onSave(
        {
          title: title.trim(),
          author: author.trim(),
          isbn: cleanedIsbn || null,
          year: year === '' ? null : Number(year),
          language,
          categoryId: Number(categoryId),
          description: description.trim() || null,
        },
        coverSource(),
      )
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const coverOptions = [
    ...(book ? [{ value: 'keep', label: text.coverKeep }] : []),
    { value: 'isbn', label: text.coverIsbn },
    { value: 'file', label: text.coverFile },
    { value: 'url', label: text.coverUrl },
  ]
  const preview = {
    keep: book?.coverUrl ?? null,
    isbn: googlePreview,
    file: filePreview,
    url: coverUrl.trim().startsWith('https://') ? coverUrl.trim() : null,
  }[coverKind]

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack>
        <Group align="flex-end" wrap="nowrap">
          <TextInput
            label={text.isbn}
            flex={1}
            maw={320}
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
        {lookupError && (
          <Alert color="yellow" variant="light">
            {lookupError}
          </Alert>
        )}
        {/* Limits match SaveBookRequest in the backend. */}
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
        <Group grow align="flex-start">
          <NumberInput
            label={text.year}
            min={1000}
            max={2100}
            allowDecimal={false}
            allowNegative={false}
            value={year}
            error={errors.year}
            onChange={(value) => {
              setYear(value)
              clearError('year')
            }}
          />
          <Select
            label={text.language}
            required
            allowDeselect={false}
            data={languages.map((l) => ({
              value: l,
              label: languageLabels[l],
            }))}
            value={language}
            onChange={(value) => value && setLanguage(value as BookLanguage)}
          />
          <Select
            label={text.category}
            required
            searchable
            data={categories.map((c) => ({
              value: String(c.id),
              label: c.nameLt,
            }))}
            value={categoryId}
            error={errors.category}
            onChange={(value) => {
              setCategoryId(value)
              clearError('category')
            }}
          />
        </Group>
        <Textarea
          label={text.description}
          maxLength={2000}
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.currentTarget.value)}
        />
        <Stack gap="xs">
          <Text size="sm" fw={500}>
            {text.cover}
          </Text>
          <Group align="flex-start" wrap="nowrap">
            <Stack flex={1} gap="xs">
              <SegmentedControl
                data={coverOptions}
                value={coverKind}
                onChange={(value) => {
                  setCoverKind(value as CoverKind)
                  clearError('cover')
                }}
              />
              {coverKind === 'isbn' && (
                <Text size="xs" c="dimmed">
                  {text.coverIsbnHint}
                </Text>
              )}
              {coverKind === 'file' && (
                <FileInput
                  label={text.coverFileLabel}
                  accept={coverTypes.join(',')}
                  clearable
                  value={coverFile}
                  onChange={handleFile}
                />
              )}
              {coverKind === 'url' && (
                <TextInput
                  label={text.coverUrlLabel}
                  maxLength={500}
                  value={coverUrl}
                  onChange={(e) => {
                    setCoverUrl(e.currentTarget.value)
                    clearError('cover')
                  }}
                />
              )}
              {errors.cover && (
                <Text size="sm" c="red">
                  {errors.cover}
                </Text>
              )}
            </Stack>
            <BookCover coverUrl={preview} className={classes.preview} />
          </Group>
        </Stack>
        {error && (
          <Alert color="red" title={text.failed}>
            {error}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button type="submit" loading={busy} disabled={lookingUp}>
            {submitLabel}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

export default BookForm
