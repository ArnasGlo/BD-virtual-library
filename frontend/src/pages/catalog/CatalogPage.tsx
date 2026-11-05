import {
  Alert,
  Group,
  Loader,
  Pagination,
  Select,
  SimpleGrid,
  Switch,
  Text,
  Title,
} from '@mantine/core'
import { useSearchParams } from 'react-router'
import { getBooks } from '../../api/books.ts'
import type { BookLanguage, BookSort } from '../../api/books.ts'
import { getCategories } from '../../api/categories.ts'
import { languageLabels } from '../../components/languageLabels.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import { useSelectedBranch } from '../../hooks/useSelectedBranch.ts'
import BookCard from './BookCard.tsx'
import classes from './CatalogPage.module.css'

const text = {
  title: 'Katalogas',
  category: 'Kategorija',
  allCategories: 'Visos kategorijos',
  language: 'Kalba',
  allLanguages: 'Visos kalbos',
  availableOnly: 'Tik laisvos',
  sort: 'Rikiuoti',
  loadFailed: 'Nepavyko įkelti knygų',
  empty: 'Knygų nerasta.',
  found: (count: number) => `Rasta knygų: ${count}`,
}

const pageSize = 24

const sortOptions: { value: BookSort; label: string }[] = [
  { value: 'Title', label: 'Pagal pavadinimą' },
  { value: 'Author', label: 'Pagal autorių' },
  { value: 'Newest', label: 'Naujausios' },
]

const languages = Object.keys(languageLabels) as BookLanguage[]

// URL values are typed by hand, so unknown ones are ignored instead of sent to the API.
function parseLanguage(value: string | null) {
  return languages.find((l) => l === value)
}

function parseSort(value: string | null): BookSort {
  return sortOptions.find((o) => o.value === value)?.value ?? 'Title'
}

function parsePositiveInt(value: string | null) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : undefined
}

// Filters live in the URL so a reload or a shared link shows the same list; the branch comes from the top bar.
function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [branchId] = useSelectedBranch()

  const search = searchParams.get('search') ?? undefined
  const categoryId = parsePositiveInt(searchParams.get('category'))
  const language = parseLanguage(searchParams.get('language'))
  const availableOnly = searchParams.get('available') === 'true'
  const sort = parseSort(searchParams.get('sort'))
  const page = parsePositiveInt(searchParams.get('page')) ?? 1

  const { data, error, loading } = useApiData(
    (signal) =>
      getBooks(
        {
          search,
          categoryId,
          language,
          branchId: branchId ?? undefined,
          availableOnly,
          sort,
          page,
          pageSize,
        },
        signal,
      ),
    [search, categoryId, language, branchId, availableOnly, sort, page],
  )
  const { data: categories } = useApiData(getCategories, [])

  // Any filter change starts again from page 1.
  function setFilter(name: string, value: string | null) {
    setSearchParams((params) => {
      if (value === null) {
        params.delete(name)
      } else {
        params.set(name, value)
      }
      params.delete('page')
      return params
    })
  }

  function setPage(value: number) {
    setSearchParams((params) => {
      params.set('page', String(value))
      return params
    })
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      <Title order={1}>{text.title}</Title>

      <Group className={classes.filters} gap="sm">
        <Select
          aria-label={text.category}
          placeholder={text.allCategories}
          data={(categories ?? []).map((c) => ({
            value: String(c.id),
            label: c.nameLt,
          }))}
          value={categoryId === undefined ? null : String(categoryId)}
          onChange={(value) => setFilter('category', value)}
          clearable
          className={classes.select}
        />
        <Select
          aria-label={text.language}
          placeholder={text.allLanguages}
          data={languages.map((l) => ({ value: l, label: languageLabels[l] }))}
          value={language ?? null}
          onChange={(value) => setFilter('language', value)}
          clearable
          className={classes.select}
        />
        <Switch
          label={text.availableOnly}
          checked={availableOnly}
          onChange={(event) =>
            setFilter('available', event.currentTarget.checked ? 'true' : null)
          }
        />
        <Select
          aria-label={text.sort}
          data={sortOptions}
          value={sort}
          onChange={(value) =>
            setFilter('sort', value === 'Title' ? null : value)
          }
          allowDeselect={false}
          className={`${classes.select} ${classes.sort}`}
        />
      </Group>

      {error ? (
        <Alert color="red" title={text.loadFailed}>
          {error.message}
        </Alert>
      ) : !data ? (
        <Loader />
      ) : data.items.length === 0 ? (
        <Text c="dimmed">{text.empty}</Text>
      ) : (
        // Old results stay visible, dimmed, while the next page or filter loads.
        <div className={loading ? classes.stale : undefined}>
          <SimpleGrid
            cols={{ base: 2, xs: 3, md: 4, lg: 5, xl: 6 }}
            spacing={20}
            verticalSpacing={40}
          >
            {data.items.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </SimpleGrid>
          <Group justify="space-between" mt={40}>
            <Text size="sm" fw={600}>
              {text.found(data.totalCount)}
            </Text>
            <Pagination
              total={Math.ceil(data.totalCount / pageSize)}
              value={page}
              onChange={setPage}
              size="sm"
            />
          </Group>
        </div>
      )}
    </>
  )
}

export default CatalogPage
