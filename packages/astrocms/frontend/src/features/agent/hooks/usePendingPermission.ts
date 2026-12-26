import { useState, useEffect, useCallback } from 'react'
import type { PendingPermission } from '../../../api.js'

export function usePendingPermission(active: boolean) {
  const [permission, setPermission] = useState<PendingPermission | null>(null)

  // The next request may arrive before the answered one is cleared
  const clear = useCallback(
    (id: string) =>
      setPermission((current) => (current?.id === id ? null : current)),
    []
  )

  useEffect(() => {
    if (!active) {
      setPermission(null)
      return
    }

    const eventSource = new EventSource('/astrocms/api/claude/permissions/events')

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        setPermission({ pending: true, ...data })
      } catch {
        // ignore
      }
    }

    return () => {
      eventSource.close()
    }
  }, [active])

  return { permission, clear }
}
