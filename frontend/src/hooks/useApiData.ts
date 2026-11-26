import { useEffect, useState } from 'react'
import type { DependencyList } from 'react'

type ApiState<T> = {
  data: T | undefined
  error: Error | undefined
  loading: boolean
}

type ApiData<T> = ApiState<T> & {
  // Replaces the loaded data after a save, so the page doesn't refetch.
  setData: (data: T) => void
  // Loads again, keeping the current data on screen until the new data arrives.
  reload: () => void
}

export function useApiData<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
): ApiData<T> {
  const [state, setState] = useState<ApiState<T>>({
    data: undefined,
    error: undefined,
    loading: true,
  })
  const [version, setVersion] = useState(0)

  // The caller lists what `load` depends on, as with useMemo, so the rule can't check it here.
  /* oxlint-disable react/exhaustive-deps */
  useEffect(() => {
    const controller = new AbortController()
    setState((current) => ({ ...current, error: undefined, loading: true }))
    // A stale load (deps changed or unmounted) must not overwrite newer state.
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setState({ data, error: undefined, loading: false })
        }
      },
      (err) => {
        if (!controller.signal.aborted) {
          setState({ data: undefined, error: err as Error, loading: false })
        }
      },
    )
    return () => controller.abort()
  }, [...deps, version])
  /* oxlint-enable react/exhaustive-deps */

  const setData = (data: T) =>
    setState({ data, error: undefined, loading: false })
  const reload = () => setVersion((v) => v + 1)

  return { ...state, setData, reload }
}
