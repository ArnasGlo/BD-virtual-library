import { Alert, Button, Skeleton, Stack, Text, Title } from '@mantine/core'
import { getDashboard } from '../../api/dashboard.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import classes from './Dashboard.module.css'
import DueBanner from './DueBanner.tsx'
import KpiTile from './KpiTile.tsx'
import MyLoansCard from './MyLoansCard.tsx'
import ReadingCharts from './ReadingCharts.tsx'

const text = {
  title: 'Pradžia',
  loadFailed: 'Nepavyko įkelti pradžios puslapio',
  retry: 'Bandyti dar kartą',
  borrowed: 'Paimta dabar',
  dueSoon: 'Grąžinti per 3 d.',
  readThisYear: 'Perskaityta šiais metais',
  vsLastYear: (diff: number) =>
    diff === 0
      ? 'Tiek pat, kiek pernai tuo metu'
      : `${diff > 0 ? '+' : '−'}${Math.abs(diff)}, palyginti su pernai tuo metu`,
  library: 'Biblioteka',
  activeLoans: 'Aktyvios paskolos',
  overdue: 'Vėluoja grąžinti',
  pendingReturns: 'Laukia patvirtinimo',
  reservationsWaiting: 'Laukia atsiėmimo',
}

// The home page: what needs your attention, your loans and your reading, and for staff the library's to-do counts.
function DashboardPage() {
  const { data, error, reload } = useApiData(
    (signal) => getDashboard(signal),
    [],
  )

  return (
    <>
      <Title order={1} mb="lg">
        {text.title}
      </Title>
      {error ? (
        <Alert color="red" title={text.loadFailed}>
          <Text size="sm" mb="sm">
            {error.message}
          </Text>
          <Button size="xs" variant="default" onClick={reload}>
            {text.retry}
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
            <KpiTile label={text.borrowed} value={data.borrowedCount} />
            <KpiTile
              label={text.dueSoon}
              value={data.dueSoonCount}
              highlighted={data.dueSoonCount > 0}
            />
            <KpiTile
              label={text.readThisYear}
              value={data.readThisYear}
              caption={text.vsLastYear(
                data.readThisYear - data.readLastYearToDate,
              )}
            />
          </div>
          {data.library && (
            <section aria-label={text.library}>
              <Title order={2} size="h4" mb="sm">
                {text.library}
              </Title>
              <div className={classes.tiles}>
                <KpiTile
                  label={text.activeLoans}
                  value={data.library.activeLoans}
                />
                <KpiTile
                  label={text.overdue}
                  value={data.library.overdue}
                  highlighted={data.library.overdue > 0}
                  to="/returns"
                />
                <KpiTile
                  label={text.pendingReturns}
                  value={data.library.pendingReturns}
                  to="/returns"
                />
                <KpiTile
                  label={text.reservationsWaiting}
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
