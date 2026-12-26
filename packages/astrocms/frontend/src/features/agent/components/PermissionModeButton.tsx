import React, { useCallback, useState } from 'react'
import type { IconType } from 'react-icons'
import {
  TbCheck,
  TbChevronDown,
  TbListCheck,
  TbLockOpen,
  TbPencil,
  TbShieldQuestion,
} from 'react-icons/tb'
import {
  PERMISSION_MODES,
  type PermissionMode,
} from '../../../../../shared/permissionModes.js'
import { Menu, MenuLabel } from '../../common/components/Menu.js'
import { useAgentRuntime } from '../contexts/AgentRuntimeContext.js'

const MODES: Record<
  PermissionMode,
  { label: string; description: string; icon: IconType }
> = {
  default: {
    label: 'Ask first',
    description: 'Approve every edit and command',
    icon: TbShieldQuestion,
  },
  acceptEdits: {
    label: 'Accept edits',
    description: 'Ask only for other commands',
    icon: TbPencil,
  },
  plan: {
    label: 'Plan',
    description: 'Submit a plan before changing anything',
    icon: TbListCheck,
  },
  bypassPermissions: {
    label: 'Bypass permissions',
    description: 'Run everything without asking',
    icon: TbLockOpen,
  },
}

const MENU_HEIGHT = 228

/** Composer control that picks what the agent may do without asking. */
export function PermissionModeButton() {
  const { permissionMode, setPermissionMode, isRunning } = useAgentRuntime()
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  const { label, icon: Icon } = MODES[permissionMode]
  const tone =
    permissionMode === 'bypassPermissions'
      ? 'bg-warning-soft text-warning-text'
      : 'text-text-muted enabled:hover:bg-surface-hover enabled:hover:text-text'

  return (
    <>
      <button
        type="button"
        // The mode is sent with each message, so it cannot change mid-run
        disabled={isRunning}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          setMenu({ x: rect.left, y: rect.top - MENU_HEIGHT - 4 })
        }}
        aria-haspopup="menu"
        aria-expanded={!!menu}
        aria-label={`Permission mode: ${label}`}
        className={`inline-flex h-8 min-w-0 items-center gap-1.5 rounded-md px-2 text-xs cursor-pointer transition-colors duration-150 disabled:cursor-default disabled:opacity-50 ${tone}`}
      >
        <Icon size={15} className="shrink-0" />
        <span className="truncate">{label}</span>
        <TbChevronDown size={13} className="shrink-0" />
      </button>
      {menu && (
        <Menu
          x={menu.x}
          y={menu.y}
          width={280}
          estimatedHeight={MENU_HEIGHT}
          onClose={closeMenu}
        >
          <MenuLabel>Permission mode</MenuLabel>
          {PERMISSION_MODES.map((mode) => {
            const option = MODES[mode]
            const active = mode === permissionMode
            return (
              <button
                key={mode}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setPermissionMode(mode)
                  closeMenu()
                }}
                className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left cursor-pointer transition-colors duration-100 hover:bg-surface-hover ${
                  active ? 'bg-surface-hover' : ''
                }`}
              >
                <option.icon size={16} className="shrink-0 text-text-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block text-ui text-text">{option.label}</span>
                  <span className="block text-xs text-text-muted">
                    {option.description}
                  </span>
                </span>
                {active && (
                  <TbCheck size={16} className="shrink-0 text-accent-text" />
                )}
              </button>
            )
          })}
        </Menu>
      )}
    </>
  )
}
