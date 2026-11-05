import { useLocalStorage } from '@mantine/hooks'

// The reader's branch, remembered in this browser. null = all branches.
// Every caller shares the value: Mantine syncs hooks with the same key.
export function useSelectedBranch() {
  return useLocalStorage<number | null>({
    key: 'viko-library.branch',
    defaultValue: null,
    // Read on first render, so the catalog doesn't load once for all branches first.
    getInitialValueInEffect: false,
  })
}
