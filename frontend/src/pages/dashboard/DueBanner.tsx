import { Alert, Anchor } from '@mantine/core'
import { Link } from 'react-router'
import type { UrgentLoan } from '../../api/dashboard.ts'

const text = {
  overdueTitle: (count: number) =>
    count > 1 ? `Vėluojančių knygų: ${count}` : 'Vėluojate grąžinti knygą',
  overdue: (title: string, daysLate: number) =>
    daysLate > 0
      ? `„${title}“ vėluoja ${daysLate} d. Kol negrąžinsite, negalėsite skolintis ir rezervuoti.`
      : `„${title}“ jau turėjo būti grąžinta. Kol negrąžinsite, negalėsite skolintis ir rezervuoti.`,
  dueTitle: 'Artėja grąžinimo terminas',
  due: (title: string, daysLeft: number) =>
    daysLeft === 0
      ? `„${title}“ reikia grąžinti šiandien.`
      : `„${title}“ reikia grąžinti po ${daysLeft} d.`,
  myBooks: 'Mano knygos',
}

type DueBannerProps = {
  loan: UrgentLoan | null
  overdueCount: number
  // The backend decides what "due soon" means; the most urgent loan is then one of them.
  dueSoonCount: number
}

// Only when a loan is overdue (red) or due within 3 days (yellow): the one thing to act on first.
function DueBanner({ loan, overdueCount, dueSoonCount }: DueBannerProps) {
  if (!loan || (!loan.isOverdue && dueSoonCount === 0)) {
    return null
  }

  const link = (
    <Anchor component={Link} to="/my-books" size="sm" ml={4}>
      {text.myBooks}
    </Anchor>
  )
  return loan.isOverdue ? (
    <Alert color="red" title={text.overdueTitle(overdueCount)}>
      {text.overdue(loan.title, -loan.daysLeft)}
      {link}
    </Alert>
  ) : (
    <Alert color="yellow" title={text.dueTitle}>
      {text.due(loan.title, loan.daysLeft)}
      {link}
    </Alert>
  )
}

export default DueBanner
