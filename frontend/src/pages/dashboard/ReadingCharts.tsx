import { BarChart } from '@mantine/charts'
import { Text } from '@mantine/core'
import type { Dashboard } from '../../api/dashboard.ts'
import classes from './Dashboard.module.css'

const text = {
  perMonth: 'Perskaitytos knygos',
  perMonthHint: 'Grąžintos knygos per paskutinius 12 mėnesių',
  categories: 'Mėgstamiausios kategorijos',
  categoriesHint: 'Paskolos per paskutinius 12 mėnesių',
  books: 'Knygos',
  empty:
    'Skaitymo statistika atsiras, kai pasiskolinsite ir grąžinsite pirmąją knygą.',
}

// Intl gives Lithuanian short months as numbers ("01"), so the usual abbreviations are listed here.
const monthLabels = [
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

const chartHeight = 220
const series = [{ name: 'count', label: text.books, color: 'brand.6' }]

type ReadingChartsProps = Pick<Dashboard, 'booksPerMonth' | 'topCategories'>

function ReadingCharts({ booksPerMonth, topCategories }: ReadingChartsProps) {
  if (topCategories.length === 0 && booksPerMonth.every((m) => m.count === 0)) {
    return (
      <Text c="dimmed" size="sm">
        {text.empty}
      </Text>
    )
  }

  const months = booksPerMonth.map((m) => ({
    // month is the first day, YYYY-MM-01.
    month: monthLabels[Number(m.month.slice(5, 7)) - 1],
    count: m.count,
  }))
  const categories = topCategories.map((c) => ({
    name: c.nameLt,
    count: c.count,
  }))

  return (
    <div className={classes.charts}>
      <section className={classes.card} aria-label={text.perMonth}>
        <Text className={classes.cardTitle}>{text.perMonth}</Text>
        <Text className={classes.label} mb="md">
          {text.perMonthHint}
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
      <section className={classes.card} aria-label={text.categories}>
        <Text className={classes.cardTitle}>{text.categories}</Text>
        <Text className={classes.label} mb="md">
          {text.categoriesHint}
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
