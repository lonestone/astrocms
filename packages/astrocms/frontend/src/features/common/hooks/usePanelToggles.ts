import { useCallback, useEffect, useState } from 'react'
import { useMediaQuery } from './useMediaQuery.js'
import { usePersistedPanel } from './usePersistedPanel.js'

/** Below Tailwind's `lg`, the side panels turn into drawers. */
const COMPACT_QUERY = '(width < 64rem)'

type Drawer = 'files' | 'agent'

/**
 * Open state of the side panels. On wide screens the sidebar is always there
 * and the agent panel remembers its state. On compact ones, a single drawer
 * opens at a time, and closes on every navigation (`locationKey` changes).
 */
export function usePanelToggles(locationKey: string) {
  const compact = useMediaQuery(COMPACT_QUERY)
  const [agentPinned, setAgentPinned] = usePersistedPanel(
    'cms-agent-panel-open'
  )
  const [drawer, setDrawer] = useState<Drawer | null>(null)

  useEffect(() => {
    setDrawer(null)
  }, [locationKey, compact])

  const closeDrawer = useCallback(() => setDrawer(null), [])

  const toggleFiles = useCallback(
    () => setDrawer((d) => (d === 'files' ? null : 'files')),
    []
  )

  const openAgent = useCallback(() => {
    if (compact) setDrawer('agent')
    else setAgentPinned(true)
  }, [compact, setAgentPinned])

  const toggleAgent = useCallback(() => {
    if (compact) setDrawer((d) => (d === 'agent' ? null : 'agent'))
    else setAgentPinned((open) => !open)
  }, [compact, setAgentPinned])

  return {
    filesOpen: compact && drawer === 'files',
    agentOpen: compact ? drawer === 'agent' : agentPinned,
    drawerOpen: compact && drawer !== null,
    toggleFiles,
    openAgent,
    toggleAgent,
    closeDrawer,
  }
}
