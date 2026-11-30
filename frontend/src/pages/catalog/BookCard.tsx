import { useTranslation } from 'react-i18next'
import { Text } from '@mantine/core'
import { Link } from 'react-router'
import type { BookListItem } from '../../api/books.ts'
import BookCover from '../../components/BookCover.tsx'
import classes from './BookCard.module.css'

type BookCardProps = {
  book: BookListItem
}

function BookCard({ book }: BookCardProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'bookCard' })
  const free = book.freeCopies > 0

  return (
    <article>
      <Link to={`/books/${book.id}`} className={classes.link}>
        <BookCover coverUrl={book.coverUrl} className={classes.cover} />
        <Text title={book.title} lineClamp={2} className={classes.title}>
          {book.title}
        </Text>
      </Link>
      <Text lineClamp={1} className={classes.author}>
        {book.author}
      </Text>
      <Text
        className={classes.availability}
        c={free ? 'var(--app-success)' : 'var(--app-danger)'}
      >
        {free ? t('free', { count: book.freeCopies }) : t('none')}
      </Text>
    </article>
  )
}

export default BookCard
