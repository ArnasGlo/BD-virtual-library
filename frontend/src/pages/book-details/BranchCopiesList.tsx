import { useTranslation } from 'react-i18next'
import { useLocalized } from '../../i18n/useLocalized.ts'
import { Radio, Text, Title } from '@mantine/core'
import { MdLocationCity } from 'react-icons/md'
import type { BranchCopies } from '../../api/books.ts'
import classes from './BranchCopiesList.module.css'

type BranchCopiesListProps = {
  branches: BranchCopies[]
  homeBranchId: number | null
  value: number | null
  onChange: (branchId: number) => void
}

// The design's "Reserve at" column: the chosen card is the branch the hold button acts on.
function BranchCopiesList({
  branches,
  homeBranchId,
  value,
  onChange,
}: BranchCopiesListProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'branchCopiesList' })
  const localized = useLocalized()
  // The reader's own branch first, the rest in the API's order.
  const sorted = [...branches].sort(
    (a, b) =>
      Number(b.branchId === homeBranchId) - Number(a.branchId === homeBranchId),
  )

  return (
    <section>
      {/* Mantine radio values are strings; the page works with numeric ids. The heading as label
          also names the radio group for screen readers. */}
      <Radio.Group
        label={
          <Title order={2} className={classes.title}>
            {t('title')}
          </Title>
        }
        value={value === null ? null : String(value)}
        onChange={(branchId) => onChange(Number(branchId))}
      >
        {sorted.length === 0 && <Text c="dimmed">{t('none')}</Text>}
        <div className={classes.list}>
          {sorted.map((branch) => (
            <Radio.Card
              key={branch.branchId}
              value={String(branch.branchId)}
              className={classes.card}
            >
              <Radio.Indicator />
              <MdLocationCity size={20} aria-hidden="true" />
              <div>
                {branch.branchId === homeBranchId && (
                  <Text className={classes.yourBranch}>{t('yourBranch')}</Text>
                )}
                <Text className={classes.name}>
                  {localized(branch.nameLt, branch.nameEn)}
                </Text>
                <Text
                  className={classes.count}
                  c={
                    branch.freeCopies > 0
                      ? 'var(--app-success)'
                      : 'var(--app-danger)'
                  }
                >
                  {branch.freeCopies > 0
                    ? t('free', {
                        free: branch.freeCopies,
                        total: branch.totalCopies,
                      })
                    : t('noneFree', { total: branch.totalCopies })}
                </Text>
                <Text className={classes.address}>{branch.address}</Text>
              </div>
            </Radio.Card>
          ))}
        </div>
      </Radio.Group>
    </section>
  )
}

export default BranchCopiesList
