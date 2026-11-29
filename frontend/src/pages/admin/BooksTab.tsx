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
import { languageLabels } from '../../components/languageLabels.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import classes from './AdminPage.module.css'

const text = {
  intro:
    'Katalogo knygos. Atidarykite knygą, kad pakeistumėte jos duomenis, viršelį ar egzempliorius.',
  add: 'Nauja knyga',
  search: 'Ieškoti pagal pavadinimą ar autorių',
  loadFailed: 'Nepavyko įkelti knygų',
  empty: 'Knygų nerasta.',
  book: 'Knyga',
  category: 'Kategorija',
  language: 'Kalba',
  free: 'Laisvų egz.',
  edit: 'Redaguoti',
}

const pageSize = 20

function BooksTab() {
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search.trim(), 300)
  const [page, setPage] = useState(1)
  const { data, error } = useApiData(
    (signal) => getBooks({ search: debouncedSearch, page, pageSize }, signal),
    [debouncedSearch, page],
  )
  const { data: categories } = useApiData((signal) => getCategories(signal), [])
  const categoryName = (id: number) =>
    categories?.find((c) => c.id === id)?.nameLt ?? ''

  let content
  if (error) {
    content = (
      <Alert color="red" title={text.loadFailed}>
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
    content = <Text c="dimmed">{text.empty}</Text>
  } else {
    content = (
      <>
        <Table.ScrollContainer minWidth={720}>
          <Table verticalSpacing="md" className={classes.table}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{text.book}</Table.Th>
                <Table.Th>{text.category}</Table.Th>
                <Table.Th>{text.language}</Table.Th>
                <Table.Th>{text.free}</Table.Th>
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
                  <Table.Td>{categoryName(book.categoryId)}</Table.Td>
                  <Table.Td>{languageLabels[book.language]}</Table.Td>
                  <Table.Td>{book.freeCopies}</Table.Td>
                  <Table.Td>
                    <Group justify="flex-end">
                      <Button
                        component={Link}
                        to={`/admin/books/${book.id}`}
                        size="xs"
                        variant="default"
                      >
                        {text.edit}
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
      <Group justify="space-between" align="flex-start" mb="lg">
        <Text c="dimmed" className={classes.intro}>
          {text.intro}
        </Text>
        <Button component={Link} to="/admin/books/new">
          {text.add}
        </Button>
      </Group>
      <TextInput
        mb="lg"
        maw={420}
        leftSection={<MdSearch aria-hidden="true" />}
        placeholder={text.search}
        aria-label={text.search}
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
