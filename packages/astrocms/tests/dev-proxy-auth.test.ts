import { createServer, request } from 'http'
import type { Server } from 'http'
import type { AddressInfo } from 'net'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const portOf = (server: Server) => (server.address() as AddressInfo).port

describe('authentication with a password set', () => {
  let dev: Server
  let proxy: Server
  let hits: number
  let cookie: string

  beforeEach(async () => {
    vi.stubEnv('ASTROCMS_PASSWORD', 'secret')
    vi.resetModules()
    const auth = await import('../backend/auth.js')
    const { createDevProxy } = await import('../backend/dev-proxy.js')
    cookie = `${auth.AUTH_COOKIE}=${auth.createToken()}`

    hits = 0
    dev = createServer((_req, res) => {
      hits++
      res.end('ok')
    })
    dev.on('upgrade', (_req, socket) => {
      hits++
      socket.end(
        'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n'
      )
    })
    await new Promise<void>((r) => dev.listen(0, '127.0.0.1', r))

    const devProxy = createDevProxy(String(portOf(dev)))
    const app = new Hono()
    app.use('/astrocms/*', auth.authMiddleware)
    app.all('/astrocms/*', (c) => c.text('cms'))
    app.all('*', devProxy.handleRequest)
    await new Promise<void>((r) => {
      proxy = serve({ fetch: app.fetch, port: 0 }, () => r()) as Server
    })
    proxy.on('upgrade', devProxy.handleUpgrade)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    dev.close()
    proxy.close()
  })

  function send(path: string, headers: Record<string, string> = {}) {
    return new Promise<{ status?: number; location?: string }>(
      (resolve, reject) => {
        request({ port: portOf(proxy), path, headers })
          .on('response', (res) => {
            res.resume()
            resolve({ status: res.statusCode, location: res.headers.location })
          })
          .on('upgrade', (res, socket) => {
            socket.destroy()
            resolve({ status: res.statusCode })
          })
          .on('error', reject)
          .end()
      }
    )
  }

  const websocket = { Connection: 'Upgrade', Upgrade: 'websocket' }

  it('keeps anonymous requests away from the dev server', async () => {
    expect((await send('/@id/__vite-browser-external:x')).status).toBe(401)
    expect((await send('/', { cookie: 'astrocms_auth=a.b' })).status).toBe(401)
    expect((await send('/', websocket)).status).toBe(401)
    expect(hits).toBe(0)
  })

  it('sends anonymous visitors of a page to the login', async () => {
    expect(await send('/', { accept: 'text/html' })).toEqual({
      status: 302,
      location: '/astrocms/',
    })
    expect(hits).toBe(0)
  })

  it('lets a logged-in editor through', async () => {
    expect((await send('/', { cookie })).status).toBe(200)
    expect((await send('/', { ...websocket, cookie })).status).toBe(101)
    expect(hits).toBe(2)
  })

  it('only exempts the auth routes of the CMS', async () => {
    expect((await send('/astrocms/api/auth/status')).status).toBe(200)
    expect((await send('/astrocms/content/api/auth/x')).status).toBe(401)
  })
})
