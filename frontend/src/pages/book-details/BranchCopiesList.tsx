import { Text, Title } from '@mantine/core'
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
  selectedBranchId: number | null
}

// The design's "Reserve at" column, read-only until reservations (milestone 5) add the buttons.
function BranchCopiesList({
  branches,
  selectedBranchId,
}: BranchCopiesListProps) {
  // The reader's own branch first, the rest in the API's order.
  const sorted = [...branches].sort(
    (a, b) =>
      Number(b.branchId === selectedBranchId) -
      Number(a.branchId === selectedBranchId),
  )

  return (
    <section>
      <Title order={2} className={classes.title}>
        {text.title}
      </Title>
      {sorted.length === 0 && <Text c="dimmed">{text.none}</Text>}
      <ul className={classes.list}>
        {sorted.map((branch) => {
          const selected = branch.branchId === selectedBranchId
          return (
            <li
              key={branch.branchId}
              className={
                selected ? `${classes.card} ${classes.selected}` : classes.card
              }
            >
              <MdLocationCity size={20} aria-hidden="true" />
              <div>
                {selected && (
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
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default BranchCopiesList
