import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * Unit tests for the auth module. PASSWORD is read from the environment at
 * module import time, so each suite stubs ASTROCMS_PASSWORD and re-imports
 * via vi.resetModules().
 */

async function loadAuth(password: string) {
  vi.stubEnv('ASTROCMS_PASSWORD', password)
  vi.resetModules()
  return await import('../backend/auth.js')
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('without a password', () => {
  it('skips auth entirely', async () => {
    const auth = await loadAuth('')
    expect(auth.isAuthRequired()).toBe(false)
    expect(auth.checkPassword('anything')).toBe(false)
    expect(auth.isAuthorized(undefined)).toBe(true)
    expect(auth.isAuthorized('astrocms_auth=garbage')).toBe(true)
  })
})

describe('with a password', () => {
  it('checks the password', async () => {
    const auth = await loadAuth('hunter2')
    expect(auth.isAuthRequired()).toBe(true)
    expect(auth.checkPassword('hunter2')).toBe(true)
    expect(auth.checkPassword('wrong')).toBe(false)
  })

  it('accepts freshly created tokens', async () => {
    const auth = await loadAuth('hunter2')
    expect(auth.isValidToken(auth.createToken())).toBe(true)
  })

  it('rejects tokens signed with a different password', async () => {
    const other = await loadAuth('other-pass')
    const token = other.createToken()
    vi.stubEnv('ASTROCMS_PASSWORD', 'hunter2')
    vi.resetModules()
    const auth = await import('../backend/auth.js')
    expect(auth.isValidToken(token)).toBe(false)
  })

  it('rejects tampered payloads', async () => {
    const auth = await loadAuth('hunter2')
    const token = auth.createToken()
    const [sig] = token.split('.')
    expect(auth.isValidToken(`deadbeef.${sig}`)).toBe(false)
    expect(auth.isValidToken(`${sig}.deadbeef`)).toBe(false)
  })

  it('rejects malformed tokens', async () => {
    const auth = await loadAuth('hunter2')
    expect(auth.isValidToken(undefined)).toBe(false)
    expect(auth.isValidToken('')).toBe(false)
    expect(auth.isValidToken('no-dot-here')).toBe(false)
  })

  it('rejects expired tokens', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    const auth = await loadAuth('hunter2')
    const token = auth.createToken()
    vi.setSystemTime(new Date('2026-03-01T00:00:00Z')) // beyond 30 days
    expect(auth.isValidToken(token)).toBe(false)
    vi.useRealTimers()
  })

  it('reads the session token from the cookie header', async () => {
    const auth = await loadAuth('hunter2')
    const token = auth.createToken()
    expect(auth.isAuthorized(`astrocms_auth=${token}`)).toBe(true)
    expect(auth.isAuthorized('astrocms_auth=stale')).toBe(false)
    expect(auth.isAuthorized(undefined)).toBe(false)
  })
})