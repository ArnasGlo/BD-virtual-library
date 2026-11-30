import { useTranslation } from 'react-i18next'
import { Alert, Anchor } from '@mantine/core'
import { Link } from 'react-router'
import type { UrgentLoan } from '../../api/dashboard.ts'

type DueBannerProps = {
  loan: UrgentLoan | null
  overdueCount: number
  // The backend decides what "due soon" means; the most urgent loan is then one of them.
  dueSoonCount: number
}

// Only when a loan is overdue (red) or due within 3 days (yellow): the one thing to act on first.
function DueBanner({ loan, overdueCount, dueSoonCount }: DueBannerProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'dueBanner' })
  if (!loan || (!loan.isOverdue && dueSoonCount === 0)) {
    return null
  }

  const link = (
    <Anchor component={Link} to="/my-books" size="sm" ml={4}>
      {t('myBooks')}
    </Anchor>
  )
  return loan.isOverdue ? (
    <Alert
      color="red"
      title={
        overdueCount > 1
          ? t('overdueTitleMany', { count: overdueCount })
          : t('overdueTitle')
      }
    >
      {loan.daysLeft < 0
        ? t('overdue', { title: loan.title, daysLate: -loan.daysLeft })
        : t('overdueToday', { title: loan.title })}
      {link}
    </Alert>
  ) : (
    <Alert color="yellow" title={t('dueTitle')}>
      {loan.daysLeft === 0
        ? t('dueToday', { title: loan.title })
        : t('due', { title: loan.title, daysLeft: loan.daysLeft })}
      {link}
    </Alert>
  )
}

export default DueBanner
