import { Alert, Anchor, Badge, Skeleton, Text, Title } from '@mantine/core'
import { MdArrowBack } from 'react-icons/md'
import { Link, useParams } from 'react-router'
import { getBook } from '../../api/books.ts'
import { ApiError } from '../../api/client.ts'
import BookCover from '../../components/BookCover.tsx'
import { languageLabels } from '../../components/languageLabels.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import { useSelectedBranch } from '../../hooks/useSelectedBranch.ts'
import BranchCopiesList from './BranchCopiesList.tsx'
import classes from './BookDetailsPage.module.css'

const text = {
  back: 'Katalogas',
  loadFailed: 'Nepavyko įkelti knygos',
  notFound: 'Knyga nerasta',
  notFoundHint: 'Tokios knygos kataloge nėra.',
  details: 'Informacija',
  language: 'Kalba',
  year: 'Išleista',
  isbn: 'ISBN',
}

function BookDetailsPage() {
  const { id } = useParams()
  const [branchId] = useSelectedBranch()
  // A non-numeric id becomes NaN; the API's {id:int} route answers 404, shown as "not found".
  const { data: book, error } = useApiData(
    (signal) => getBook(Number(id), signal),
    [id],
  )

  const backLink = (
    <Anchor component={Link} to="/" className={classes.back}>
      <MdArrowBack size={16} aria-hidden="true" />
      {text.back}
    </Anchor>
  )

  if (error instanceof ApiError && error.status === 404) {
    return (
      <>
        {backLink}
        <Title order={1}>{text.notFound}</Title>
        <Text c="dimmed" mt="sm">
          {text.notFoundHint}
        </Text>
      </>
    )
  }

  if (error) {
    return (
      <>
        {backLink}
        <Alert color="red" title={text.loadFailed}>
          {error.message}
        </Alert>
      </>
    )
  }

  if (!book) {
    return (
      <>
        {backLink}
        <div className={classes.layout}>
          <Skeleton className={classes.cover} />
          <div className={classes.info}>
            <Skeleton height={32} width="80%" />
            <Skeleton height={16} width="40%" mt={16} />
            <Skeleton height={120} mt={32} />
          </div>
        </div>
      </>
    )
  }

  const facts = [
    { label: text.language, value: languageLabels[book.language] },
    { label: text.year, value: book.year },
    { label: text.isbn, value: book.isbn },
  ].filter((fact) => fact.value !== null)

  return (
    <>
      {backLink}
      <div className={classes.layout}>
        <BookCover coverUrl={book.coverUrl} className={classes.cover} />
        <div className={classes.info}>
          <Title order={1} className={classes.title}>
            {book.title}
          </Title>
          <Text className={classes.author}>{book.author}</Text>
          <Badge variant="outline" color="gray" radius="sm" mt={16}>
            {book.category.nameLt}
          </Badge>
          {book.description && (
            <Text className={classes.description}>{book.description}</Text>
          )}
          <Title order={2} className={classes.sectionTitle}>
            {text.details}
          </Title>
          <dl className={classes.facts}>
            {facts.map((fact) => (
              <div key={fact.label} className={classes.fact}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={classes.branches}>
          <BranchCopiesList
            branches={book.branches}
            selectedBranchId={branchId}
          />
        </div>
      </div>
    </>
  )
}

export default BookDetailsPage
