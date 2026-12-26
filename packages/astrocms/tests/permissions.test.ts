import { mkdtemp, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parsePermissionMode } from '../shared/permissionModes.js'

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'astrocms-perm-'))
  vi.stubEnv('ASTROCMS_ROOT', root)
  vi.stubEnv('ASTROCMS_PR_BASED_EDITS', '')
  vi.resetModules()
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await rm(root, { recursive: true, force: true })
})

async function load(prBasedEdits = false) {
  await writeFile(
    join(root, 'astrocms.json'),
    JSON.stringify({ git: { prBasedEdits } })
  )
  const mod = await import('../backend/permissions.js')
  const seen: string[] = []
  mod.subscribeToPermissions((perm) => seen.push(perm.id))
  return { ...mod, seen }
}

const options = () =>
  ({ signal: new AbortController().signal, toolUseID: 't' }) as any

describe('permission modes', () => {
  it('falls back to accepting edits', () => {
    expect(parsePermissionMode('plan')).toBe('plan')
    expect(parsePermissionMode('nope')).toBe('acceptEdits')
    expect(parsePermissionMode(undefined)).toBe('acceptEdits')
  })

  it.each(['default', 'plan'] as const)('%s never auto-allows changes', async (mode) => {
    const { permissionSettings } = await load()
    const { allowedTools } = await permissionSettings(mode)
    expect(allowedTools.join()).not.toMatch(/\b(Edit|Write|Bash)\b/)
  })

  it('bypass allows everything but questions', async () => {
    const { permissionSettings, seen } = await load()
    const { canUseTool } = await permissionSettings('bypassPermissions')
    const input = { command: 'git push' }
    expect(await canUseTool('Bash', input, options())).toMatchObject({
      behavior: 'allow',
    })
    expect(seen).toHaveLength(0)
    void canUseTool('AskUserQuestion', {}, options())
    expect(seen).toHaveLength(1)
  })

  it('bypass still asks before pushing with PR-based edits', async () => {
    const { permissionSettings, seen } = await load(true)
    const { canUseTool } = await permissionSettings('bypassPermissions')
    void canUseTool('Bash', { command: 'cd a && git -C . push' }, options())
    expect(seen).toHaveLength(1)
  })
})

describe('permission queue', () => {
  it('presents simultaneous requests one after the other', async () => {
    const { permissionSettings, respondToPermission, seen } = await load()
    const { canUseTool } = await permissionSettings('default')
    const first = canUseTool('Edit', { a: 1 }, options())
    const second = canUseTool('Write', { b: 2 }, options())
    expect(seen).toHaveLength(1)

    respondToPermission(seen[0], { allow: true })
    expect(await first).toEqual({ behavior: 'allow', updatedInput: { a: 1 } })
    expect(seen).toHaveLength(2)

    respondToPermission(seen[1], { allow: false, message: 'no' })
    expect(await second).toEqual({ behavior: 'deny', message: 'no' })
    expect(respondToPermission(seen[1], { allow: true })).toBe(false)
  })

  it('moves the session to accepting edits once a plan is approved', async () => {
    const { permissionSettings, respondToPermission, seen } = await load()
    const { canUseTool } = await permissionSettings('plan')
    const result = canUseTool('ExitPlanMode', { plan: 'x' }, options())
    respondToPermission(seen[0], { allow: true })
    expect(await result).toMatchObject({
      updatedPermissions: [{ type: 'setMode', mode: 'acceptEdits' }],
    })
  })

  it('denies pending requests when they are cancelled', async () => {
    const { permissionSettings, cancelPendingPermissions } = await load()
    const { canUseTool } = await permissionSettings('default')
    const result = canUseTool('Edit', {}, options())
    cancelPendingPermissions()
    expect(await result).toMatchObject({ behavior: 'deny' })
  })
})
