import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage } from './client'
interface Snapshot<T> {
  key: string | null
  data?: T
  error?: string
  loading: boolean
}
export function useQuery<T>(path: string | null, keepData = false) {
  const [version, setVersion] = useState(0)
  const [snapshot, setSnapshot] = useState<Snapshot<T>>({
    key: path,
    loading: path !== null,
  })
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    void api<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted)
          setSnapshot({ key: path, data, loading: false })
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setSnapshot({ key: path, error: errorMessage(error), loading: false })
      })
    return () => controller.abort()
  }, [path, version])
  const reload = useCallback(() => {
    setSnapshot(previous => keepData && previous.key === path && previous.data ? previous : { key: path, loading: path !== null })
    setVersion((value) => value + 1)
  }, [path, keepData])
  const current: Snapshot<T> =
    snapshot.key === path ? snapshot : { key: path, loading: path !== null }
  return {
    data: path ? current.data : undefined,
    error: path ? current.error : undefined,
    loading: path ? current.loading : false,
    reload,
  }
}
