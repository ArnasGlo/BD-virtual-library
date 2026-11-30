import { useTranslation } from 'react-i18next'
import { Alert, Button, Skeleton, Stack, Text, Title } from '@mantine/core'
import { getDashboard } from '../../api/dashboard.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import classes from './Dashboard.module.css'
import DueBanner from './DueBanner.tsx'
import KpiTile from './KpiTile.tsx'
import MyLoansCard from './MyLoansCard.tsx'
import ReadingCharts from './ReadingCharts.tsx'

// The home page: what needs your attention, your loans and your reading, and for staff the library's to-do counts.
function DashboardPage() {
  const { t } = useTranslation(undefined, { keyPrefix: 'dashboardPage' })
  const vsLastYear = (diff: number) =>
    diff === 0
      ? t('vsLastYearSame')
      : t('vsLastYear', { diff: `${diff > 0 ? '+' : '−'}${Math.abs(diff)}` })
  const { data, error, reload } = useApiData(
    (signal) => getDashboard(signal),
    [],
  )

  return (
    <>
      <Title order={1} mb="lg">
        {t('title')}
      </Title>
      {error ? (
        <Alert color="red" title={t('loadFailed')}>
          <Text size="sm" mb="sm">
            {error.message}
          </Text>
          <Button size="xs" variant="default" onClick={reload}>
            {t('retry')}
          </Button>
        </Alert>
      ) : !data ? (
        <div className={classes.tiles} aria-busy="true">
          {[0, 1, 2].map((tile) => (
            <Skeleton key={tile} h={104} radius="lg" />
          ))}
        </div>
      ) : (
        <Stack gap="lg">
          <DueBanner
            loan={data.mostUrgentLoan}
            overdueCount={data.overdueCount}
            dueSoonCount={data.dueSoonCount}
          />
          <div className={classes.tiles}>
            <KpiTile label={t('borrowed')} value={data.borrowedCount} />
            <KpiTile
              label={t('dueSoon')}
              value={data.dueSoonCount}
              highlighted={data.dueSoonCount > 0}
            />
            <KpiTile
              label={t('readThisYear')}
              value={data.readThisYear}
              caption={vsLastYear(data.readThisYear - data.readLastYearToDate)}
            />
          </div>
          {data.library && (
            <section aria-label={t('library')}>
              <Title order={2} size="h4" mb="sm">
                {t('library')}
              </Title>
              <div className={classes.tiles}>
                <KpiTile
                  label={t('activeLoans')}
                  value={data.library.activeLoans}
                />
                <KpiTile
                  label={t('overdue')}
                  value={data.library.overdue}
                  highlighted={data.library.overdue > 0}
                  to="/returns"
                />
                <KpiTile
                  label={t('pendingReturns')}
                  value={data.library.pendingReturns}
                  to="/returns"
                />
                <KpiTile
                  label={t('reservationsWaiting')}
                  value={data.library.reservationsWaiting}
                />
              </div>
            </section>
          )}
          <MyLoansCard />
          <ReadingCharts
            booksPerMonth={data.booksPerMonth}
            topCategories={data.topCategories}
          />
        </Stack>
      )}
    </>
  )
}

export default DashboardPage
