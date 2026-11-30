import { useTranslation } from 'react-i18next'
import { BarChart } from '@mantine/charts'
import { Text } from '@mantine/core'
import type { Dashboard } from '../../api/dashboard.ts'
import { useLocalized } from '../../i18n/useLocalized.ts'
import classes from './Dashboard.module.css'

// Intl gives Lithuanian short months as numbers ("01"), so the usual abbreviations are listed here; English
// uses Intl.
const ltMonths = [
  'saus.',
  'vas.',
  'kov.',
  'bal.',
  'geg.',
  'birž.',
  'liep.',
  'rugp.',
  'rugs.',
  'spal.',
  'lapkr.',
  'gruod.',
]

const enMonth = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  timeZone: 'UTC',
})

// month is the first day, YYYY-MM-01.
function monthLabel(month: string, language: string) {
  return language === 'en'
    ? enMonth.format(new Date(month))
    : ltMonths[Number(month.slice(5, 7)) - 1]
}

const chartHeight = 220

type ReadingChartsProps = Pick<Dashboard, 'booksPerMonth' | 'topCategories'>

function ReadingCharts({ booksPerMonth, topCategories }: ReadingChartsProps) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'readingCharts' })
  const localized = useLocalized()
  const series = [{ name: 'count', label: t('books'), color: 'brand.6' }]
  if (topCategories.length === 0 && booksPerMonth.every((m) => m.count === 0)) {
    return (
      <Text c="dimmed" size="sm">
        {t('empty')}
      </Text>
    )
  }

  const months = booksPerMonth.map((m) => ({
    month: monthLabel(m.month, i18n.language),
    count: m.count,
  }))
  const categories = topCategories.map((c) => ({
    name: localized(c.nameLt, c.nameEn),
    count: c.count,
  }))

  return (
    <div className={classes.charts}>
      <section className={classes.card} aria-label={t('perMonth')}>
        <Text className={classes.cardTitle}>{t('perMonth')}</Text>
        <Text className={classes.label} mb="md">
          {t('perMonthHint')}
        </Text>
        <BarChart
          h={chartHeight}
          data={months}
          dataKey="month"
          series={series}
          gridAxis="y"
          tickLine="none"
          yAxisProps={{ allowDecimals: false, width: 24 }}
          barProps={{ radius: [4, 4, 0, 0] }}
        />
      </section>
      <section className={classes.card} aria-label={t('categories')}>
        <Text className={classes.cardTitle}>{t('categories')}</Text>
        <Text className={classes.label} mb="md">
          {t('categoriesHint')}
        </Text>
        <BarChart
          h={chartHeight}
          data={categories}
          dataKey="name"
          series={series}
          orientation="vertical"
          gridAxis="x"
          tickLine="none"
          xAxisProps={{ allowDecimals: false }}
          // Sized to the longest name, so "Psichologija ir saviugda" stays on one line.
          yAxisProps={{ width: 'auto' }}
          barProps={{ radius: [0, 4, 4, 0], maxBarSize: 24 }}
        />
      </section>
    </div>
  )
}

export default ReadingCharts
