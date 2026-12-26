import { useCallback, useState } from 'react'
import {
  DEFAULT_PERMISSION_MODE,
  parsePermissionMode,
  type PermissionMode,
} from '../../../../../shared/permissionModes.js'

const STORAGE_KEY = 'cms-agent-permission-mode'

export interface PermissionModeState {
  permissionMode: PermissionMode
  setPermissionMode: (mode: PermissionMode) => void
}

/** Permission mode of the agent, remembered in this browser. */
export function usePermissionMode(): PermissionModeState {
  const [permissionMode, setState] = useState<PermissionMode>(() => {
    try {
      return parsePermissionMode(localStorage.getItem(STORAGE_KEY))
    } catch {
      return DEFAULT_PERMISSION_MODE
    }
  })

  const setPermissionMode = useCallback((mode: PermissionMode) => {
    setState(mode)
    try {
      localStorage.setItem(STORAGE_KEY, mode)
    } catch {}
  }, [])

  return { permissionMode, setPermissionMode }
}
