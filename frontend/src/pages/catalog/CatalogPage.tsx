import { useTranslation } from 'react-i18next'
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
import { bookLanguages } from '../../components/bookLanguages.ts'
import type { BookSort } from '../../api/books.ts'
import { useLabels } from '../../i18n/useLabels.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import { useSelectedBranch } from '../../hooks/useSelectedBranch.ts'
import BookCard from './BookCard.tsx'
import classes from './CatalogPage.module.css'

const pageSize = 24

const sortOptions: BookSort[] = ['Title', 'Author', 'Newest']

// URL values are typed by hand, so unknown ones are ignored instead of sent to the API.
function parseLanguage(value: string | null) {
  return bookLanguages.find((l) => l === value)
}

function parseSort(value: string | null): BookSort {
  return sortOptions.find((o) => o === value) ?? 'Title'
}

function parsePositiveInt(value: string | null) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : undefined
}

// Filters live in the URL so a reload or a shared link shows the same list. The category is picked
// in the sidebar and the branch in the top bar.
function CatalogPage() {
  const { t } = useTranslation(undefined, { keyPrefix: 'catalogPage' })
  const labels = useLabels()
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
      <Title order={1}>{t('title')}</Title>

      <Group className={classes.filters} gap="sm">
        <Select
          aria-label={t('language')}
          placeholder={t('allLanguages')}
          data={bookLanguages.map((l) => ({
            value: l,
            label: labels.bookLanguage(l),
          }))}
          value={language ?? null}
          onChange={(value) => setFilter('language', value)}
          clearable
          className={classes.select}
        />
        <Switch
          label={t('availableOnly')}
          checked={availableOnly}
          onChange={(event) =>
            setFilter('available', event.currentTarget.checked ? 'true' : null)
          }
        />
        <Select
          aria-label={t('sort')}
          data={sortOptions.map((o) => ({ value: o, label: t(`sortBy.${o}`) }))}
          value={sort}
          onChange={(value) =>
            setFilter('sort', value === 'Title' ? null : value)
          }
          allowDeselect={false}
          className={`${classes.select} ${classes.sort}`}
        />
      </Group>

      {error ? (
        <Alert color="red" title={t('loadFailed')}>
          {error.message}
        </Alert>
      ) : !data ? (
        <Loader />
      ) : data.totalCount === 0 ? (
        <Text c="dimmed">{t('empty')}</Text>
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
              {t('found', { count: data.totalCount })}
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
