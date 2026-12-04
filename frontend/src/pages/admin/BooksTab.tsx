import { useTranslation } from 'react-i18next'
import { useLocalized } from '../../i18n/useLocalized.ts'
import {
  Alert,
  Button,
  Center,
  Group,
  Loader,
  Pagination,
  Table,
  Text,
  TextInput,
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'
import { MdSearch } from 'react-icons/md'
import { Link } from 'react-router'
import { getBooks } from '../../api/books.ts'
import { getCategories } from '../../api/categories.ts'
import BookCover from '../../components/BookCover.tsx'
import { useLabels } from '../../i18n/useLabels.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import InfoHint from '../../components/InfoHint.tsx'
import responsive from '../../components/ResponsiveTable.module.css'
import classes from './AdminPage.module.css'

const pageSize = 20

function BooksTab() {
  const { t } = useTranslation(undefined, { keyPrefix: 'booksTab' })
  const labels = useLabels()
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search.trim(), 300)
  const [page, setPage] = useState(1)
  const { data, error } = useApiData(
    (signal) => getBooks({ search: debouncedSearch, page, pageSize }, signal),
    [debouncedSearch, page],
  )
  const { data: categories } = useApiData((signal) => getCategories(signal), [])
  const localized = useLocalized()
  const categoryName = (id: number) => {
    const category = categories?.find((c) => c.id === id)
    return category ? localized(category.nameLt, category.nameEn) : ''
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
  } else if (data.items.length === 0) {
    content = <Text c="dimmed">{t('empty')}</Text>
  } else {
    content = (
      <>
        <Table.ScrollContainer minWidth={720} className={responsive.container}>
          <Table
            verticalSpacing="md"
            className={`${classes.table} ${responsive.table}`}
          >
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('book')}</Table.Th>
                <Table.Th>{t('category')}</Table.Th>
                <Table.Th>{t('language')}</Table.Th>
                <Table.Th>{t('free')}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((book) => (
                <Table.Tr key={book.id}>
                  <Table.Td>
                    <div className={classes.book}>
                      <BookCover
                        coverUrl={book.coverUrl}
                        className={classes.cover}
                      />
                      <div>
                        <Text fw={600}>{book.title}</Text>
                        <Text size="sm" c="dimmed">
                          {book.author}
                        </Text>
                      </div>
                    </div>
                  </Table.Td>
                  <Table.Td data-label={t('category')}>
                    {categoryName(book.categoryId)}
                  </Table.Td>
                  <Table.Td data-label={t('language')}>
                    {labels.bookLanguage(book.language)}
                  </Table.Td>
                  <Table.Td data-label={t('free')}>{book.freeCopies}</Table.Td>
                  <Table.Td>
                    <Group justify="flex-end">
                      <Button
                        component={Link}
                        to={`/admin/books/${book.id}`}
                        size="xs"
                        variant="default"
                      >
                        {t('edit')}
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        {data.totalCount > pageSize && (
          <Group justify="center" mt="lg">
            <Pagination
              total={Math.ceil(data.totalCount / pageSize)}
              value={page}
              onChange={setPage}
            />
          </Group>
        )}
      </>
    )
  }

  return (
    <>
      <Group justify="space-between" align="center" mb="lg">
        <InfoHint>{t('intro')}</InfoHint>
        <Button component={Link} to="/admin/books/new">
          {t('add')}
        </Button>
      </Group>
      <TextInput
        mb="lg"
        maw={420}
        leftSection={<MdSearch aria-hidden="true" />}
        placeholder={t('search')}
        aria-label={t('search')}
        value={search}
        onChange={(e) => {
          setSearch(e.currentTarget.value)
          setPage(1)
        }}
      />
      {content}
    </>
  )
}

export default BooksTab
