import { useTranslation } from 'react-i18next'
import { Alert, Anchor, Skeleton, Text } from '@mantine/core'
import { Link } from 'react-router'
import { getMyLoans } from '../../api/loans.ts'
import BookCover from '../../components/BookCover.tsx'
import StatusBadge from '../../components/StatusBadge.tsx'
import { copyStateLooks } from '../../components/statusLooks.ts'
import { formatDate } from '../../components/formatDateTime.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import classes from './Dashboard.module.css'

const shown = 5

// The loans still out, soonest due first (the backend's order), with the full list one click away.
function MyLoansCard() {
  const { t } = useTranslation(undefined, { keyPrefix: 'myLoansCard' })
  const { data, error } = useApiData((signal) => getMyLoans(signal), [])
  const loans = data?.filter((l) => l.status === 'Active').slice(0, shown)

  let content
  if (error) {
    content = (
      <Alert color="red" title={t('loadFailed')}>
        {error.message}
      </Alert>
    )
  } else if (!loans) {
    content = <Skeleton h={64} />
  } else if (loans.length === 0) {
    content = (
      <Text c="dimmed" size="sm">
        {t('empty')}{' '}
        <Anchor component={Link} to="/catalog" size="sm">
          {t('toCatalog')}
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
                {t('returnBy', { date: formatDate(loan.dueAt) })}
              </Text>
            </div>
            {loan.isOverdue && (
              <StatusBadge {...copyStateLooks.Overdue}>
                {t('overdue')}
              </StatusBadge>
            )}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className={classes.card} aria-label={t('title')}>
      <div className={classes.cardHeader}>
        <Text className={classes.cardTitle}>{t('title')}</Text>
        <Anchor component={Link} to="/my-books" size="sm">
          {t('all')}
        </Anchor>
      </div>
      {content}
    </section>
  )
}

export default MyLoansCard
