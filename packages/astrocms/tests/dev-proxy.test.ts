import { createServer, request } from 'http'
import type { IncomingHttpHeaders, Server } from 'http'
import type { AddressInfo } from 'net'
import type { Duplex } from 'stream'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDevProxy } from '../backend/dev-proxy.js'

const portOf = (server: Server) => (server.address() as AddressInfo).port

describe('dev server proxy', () => {
  let dev: Server
  let proxy: Server
  let received: IncomingHttpHeaders
  const sockets: Duplex[] = []

  beforeEach(async () => {
    dev = createServer((req, res) => {
      received = req.headers
      res.end('ok')
    })
    // Accepts the upgrade, then echoes what it receives
    dev.on('upgrade', (req, socket) => {
      received = req.headers
      sockets.push(socket)
      if (req.url === '/refused') {
        socket.end('HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\n\r\n')
        return
      }
      socket.write(
        'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n'
      )
      socket.pipe(socket)
    })
    await new Promise<void>((r) => dev.listen(0, '127.0.0.1', r))

    const devProxy = createDevProxy(String(portOf(dev)))
    const app = new Hono()
    app.all('*', devProxy.handleRequest)
    await new Promise<void>((r) => {
      proxy = serve({ fetch: app.fetch, port: 0 }, () => r()) as Server
    })
    proxy.on('upgrade', devProxy.handleUpgrade)
  })

  afterEach(() => {
    sockets.splice(0).forEach((s) => s.destroy())
    dev.close()
    proxy.close()
  })

  function get(headers: Record<string, string>) {
    return new Promise<number | undefined>((resolve, reject) => {
      request({ port: portOf(proxy), headers }, (res) => {
        res.resume()
        resolve(res.statusCode)
      })
        .on('error', reject)
        .end()
    })
  }

  function upgrade(path: string) {
    return new Promise<{ status?: number; socket?: Duplex }>(
      (resolve, reject) => {
        request({
          port: portOf(proxy),
          path,
          headers: { Connection: 'Upgrade', Upgrade: 'websocket' },
        })
          .on('upgrade', (res, socket) =>
            resolve({ status: res.statusCode, socket })
          )
          .on('response', (res) => {
            res.resume()
            resolve({ status: res.statusCode })
          })
          .on('error', reject)
          .end()
      }
    )
  }

  it('drops Sec-Fetch-Site on navigations', async () => {
    const status = await get({
      'Sec-Fetch-Site': 'cross-site',
      'Sec-Fetch-Mode': 'navigate',
    })
    expect(status).toBe(200)
    expect(received['sec-fetch-site']).toBeUndefined()
  })

  it('keeps Sec-Fetch-Site on subresources', async () => {
    await get({ 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'no-cors' })
    expect(received['sec-fetch-site']).toBe('cross-site')
  })

  it('relays WebSocket connections both ways', async () => {
    const { status, socket } = await upgrade('/?token=abc')
    expect(status).toBe(101)
    expect(received.host).toBe(`localhost:${portOf(dev)}`)
    const echoed = new Promise((r) => socket!.once('data', (d) => r(`${d}`)))
    socket!.write('hello')
    expect(await echoed).toBe('hello')
    socket!.destroy()
  })

  it('relays a refused upgrade', async () => {
    expect((await upgrade('/refused')).status).toBe(400)
  })

  it('answers 502 when the dev server is down', async () => {
    await new Promise((r) => dev.close(r))
    expect((await upgrade('/')).status).toBe(502)
  })
})
