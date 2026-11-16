import { useLocalStorage } from '@mantine/hooks'

// The reader's branch, remembered in this browser. null = all branches.
// Every caller shares the value: Mantine syncs hooks with the same key.
export function useSelectedBranch() {
  const [stored, setBranchId] = useLocalStorage<number | null>({
    key: 'viko-library.branch',
    defaultValue: null,
    // Read on first render, so the catalog doesn't load once for all branches first.
    getInitialValueInEffect: false,
  })
  // A hand-edited or old value that isn't a number counts as "all branches".
  const branchId = typeof stored === 'number' ? stored : null
  return [branchId, setBranchId] as const
}
