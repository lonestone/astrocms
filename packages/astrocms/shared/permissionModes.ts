/**
 * How much the agent may do without asking. Names follow Claude Code:
 * - default: every edit and command needs an approval
 * - acceptEdits: file edits and common git commands run without asking
 * - plan: the agent explores and submits a plan before changing anything
 * - bypassPermissions: nothing needs an approval
 */
export const PERMISSION_MODES = [
  'default',
  'acceptEdits',
  'plan',
  'bypassPermissions',
] as const

export type PermissionMode = (typeof PERMISSION_MODES)[number]

export const DEFAULT_PERMISSION_MODE: PermissionMode = 'acceptEdits'

export function parsePermissionMode(value: unknown): PermissionMode {
  return PERMISSION_MODES.find((mode) => mode === value) ?? DEFAULT_PERMISSION_MODE
}
