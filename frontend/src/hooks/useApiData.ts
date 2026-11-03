import { useEffect, useState } from 'react'
import type { DependencyList } from 'react'

type ApiData<T> = {
  data: T | undefined
  error: Error | undefined
  loading: boolean
}

export function useApiData<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
): ApiData<T> {
  const [state, setState] = useState<ApiData<T>>({
    data: undefined,
    error: undefined,
    loading: true,
  })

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
  }, deps)
  /* oxlint-enable react/exhaustive-deps */

  return state
}
