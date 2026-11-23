import { Radio, Text, Title } from '@mantine/core'
import { MdLocationCity } from 'react-icons/md'
import type { BranchCopies } from '../../api/books.ts'
import classes from './BranchCopiesList.module.css'

const text = {
  title: 'Egzemplioriai',
  none: 'Šios knygos egzempliorių bibliotekoje nėra.',
  free: (free: number, total: number) => `Laisva ${free} iš ${total}`,
  noneFree: (total: number) => `Visi ${total} užimti`,
  yourBranch: 'Jūsų padalinys',
}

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
            {text.title}
          </Title>
        }
        value={value === null ? null : String(value)}
        onChange={(branchId) => onChange(Number(branchId))}
      >
        {sorted.length === 0 && <Text c="dimmed">{text.none}</Text>}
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
                  <Text className={classes.yourBranch}>{text.yourBranch}</Text>
                )}
                <Text className={classes.name}>{branch.nameLt}</Text>
                <Text
                  className={classes.count}
                  c={
                    branch.freeCopies > 0
                      ? 'var(--app-success)'
                      : 'var(--app-danger)'
                  }
                >
                  {branch.freeCopies > 0
                    ? text.free(branch.freeCopies, branch.totalCopies)
                    : text.noneFree(branch.totalCopies)}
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
