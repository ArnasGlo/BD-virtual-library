import { Alert, Anchor, Badge, Skeleton, Text } from '@mantine/core'
import { Link } from 'react-router'
import { getMyLoans } from '../../api/loans.ts'
import BookCover from '../../components/BookCover.tsx'
import { formatDate } from '../../components/formatDateTime.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import classes from './Dashboard.module.css'

const text = {
  title: 'Mano paskolos',
  all: 'Visos mano knygos',
  loadFailed: 'Nepavyko įkelti paskolų',
  empty: 'Šiuo metu neturite pasiskolintų knygų.',
  toCatalog: 'Ieškoti knygų kataloge',
  returnBy: (date: string) => `Grąžinti iki ${date}`,
  overdue: 'Vėluoja',
}

const shown = 5

// The loans still out, soonest due first (the backend's order), with the full list one click away.
function MyLoansCard() {
  const { data, error } = useApiData((signal) => getMyLoans(signal), [])
  const loans = data?.filter((l) => l.status === 'Active').slice(0, shown)

  let content
  if (error) {
    content = (
      <Alert color="red" title={text.loadFailed}>
        {error.message}
      </Alert>
    )
  } else if (!loans) {
    content = <Skeleton h={64} />
  } else if (loans.length === 0) {
    content = (
      <Text c="dimmed" size="sm">
        {text.empty}{' '}
        <Anchor component={Link} to="/catalog" size="sm">
          {text.toCatalog}
        </Anchor>
      </Text>
    )
  } else {
    content = (
      <ul className={classes.loans}>
        {loans.map((loan) => (
          <li key={loan.id} className={classes.loan}>
            <BookCover coverUrl={loan.coverUrl} className={classes.cover} />
            <div className={classes.loanText}>
              <Anchor component={Link} to={`/books/${loan.bookId}`} fw={500}>
                {loan.title}
              </Anchor>
              <Text size="sm" c="dimmed">
                {text.returnBy(formatDate(loan.dueAt))}
              </Text>
            </div>
            {loan.isOverdue && (
              <Badge color="red" variant="light">
                {text.overdue}
              </Badge>
            )}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className={classes.card} aria-label={text.title}>
      <div className={classes.cardHeader}>
        <Text className={classes.cardTitle}>{text.title}</Text>
        <Anchor component={Link} to="/my-books" size="sm">
          {text.all}
        </Anchor>
      </div>
      {content}
    </section>
  )
}

export default MyLoansCard
