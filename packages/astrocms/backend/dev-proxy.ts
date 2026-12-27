import { request as httpRequest } from 'http'
import type { IncomingMessage } from 'http'
import type { Duplex } from 'stream'
import type { Context } from 'hono'
import { isAuthorized } from './auth.js'

/**
 * Pass-through proxy to the website dev server, for HTTP requests and for the
 * WebSocket that Vite uses for live reload.
 *
 * A dev server can read files and run code on the machine, and is not built to
 * face the internet, so everything here requires the CMS session.
 */
export function createDevProxy(devPort: string) {
  // Vite may bind to either IPv4 (127.0.0.1) or IPv6 (::1) depending on the
  // host OS resolution of "localhost". Try both and remember which one answered.
  let preferredHost: string | null = null
  const hostCandidates = () =>
    preferredHost ? [preferredHost] : ['127.0.0.1', '::1']

  async function handleRequest(c: Context): Promise<Response> {
    if (!isAuthorized(c.req.header('cookie'))) {
      const isPage =
        c.req.method === 'GET' && c.req.header('accept')?.includes('text/html')
      return isPage ? c.redirect('/astrocms/') : c.text('Unauthorized', 401)
    }
    const incoming = new URL(c.req.url)
    const pathAndQuery = incoming.pathname + incoming.search
    const headers = new Headers(c.req.raw.headers)
    headers.delete('host')
    // Node's fetch overwrites `Sec-Fetch-Mode` with `cors`, so Astro would take
    // a page opened from a link on another site for a cross-origin subresource
    // and answer 403. Other requests keep the header, and Astro's protection.
    if (headers.get('sec-fetch-mode')?.endsWith('navigate')) {
      headers.delete('sec-fetch-site')
    }
    const init: RequestInit & { duplex?: 'half' } = {
      method: c.req.method,
      headers,
      redirect: 'manual',
    }
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      init.body = c.req.raw.body as any
      init.duplex = 'half'
    }
    let lastErr: unknown
    for (const host of hostCandidates()) {
      try {
        const urlHost = host.includes(':') ? `[${host}]` : host
        const res = await fetch(
          `http://${urlHost}:${devPort}${pathAndQuery}`,
          init
        )
        preferredHost = host
        const respHeaders = new Headers(res.headers)
        respHeaders.delete('content-encoding')
        respHeaders.delete('content-length')
        return new Response(res.body, {
          status: res.status,
          statusText: res.statusText,
          headers: respHeaders,
        })
      } catch (err) {
        lastErr = err
      }
    }
    const msg = (lastErr as any)?.message ?? String(lastErr)
    return c.text(`Dev server unavailable on port ${devPort}: ${msg}`, 502)
  }

  function handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
    // A browser tab closing abruptly must not crash the CMS.
    socket.on('error', () => socket.destroy())

    if (!isAuthorized(req.headers.cookie)) {
      socket.end(
        'HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'
      )
      return
    }

    const connect = ([host, ...otherHosts]: string[]) => {
      const proxyReq = httpRequest({
        host,
        port: devPort,
        method: req.method,
        path: req.url,
        // Vite only accepts known hosts, and the public one is unknown to it.
        headers: { ...req.headers, host: `localhost:${devPort}` },
      })
      const abort = () => proxyReq.destroy()
      socket.once('close', abort)

      proxyReq.on('upgrade', (res, proxySocket, proxyHead) => {
        preferredHost = host
        proxySocket.on('error', () => proxySocket.destroy())
        proxySocket.on('close', () => socket.destroy())
        socket.on('close', () => proxySocket.destroy())

        socket.write(responseHead(res))
        if (proxyHead.length) socket.write(proxyHead)
        if (head.length) proxySocket.write(head)
        proxySocket.pipe(socket).pipe(proxySocket)
      })
      // The dev server refused the upgrade
      proxyReq.on('response', (res) => {
        res.resume()
        socket.end(
          `HTTP/1.1 ${res.statusCode} ${res.statusMessage}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`
        )
      })
      proxyReq.on('error', () => {
        socket.off('close', abort)
        if (socket.destroyed) return
        if (otherHosts.length) return connect(otherHosts)
        socket.end(
          'HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'
        )
      })
      proxyReq.end()
    }

    connect(hostCandidates())
  }

  return { handleRequest, handleUpgrade }
}

function responseHead(res: IncomingMessage): string {
  const lines = [`HTTP/1.1 ${res.statusCode} ${res.statusMessage}`]
  for (let i = 0; i < res.rawHeaders.length; i += 2) {
    lines.push(`${res.rawHeaders[i]}: ${res.rawHeaders[i + 1]}`)
  }
  return lines.join('\r\n') + '\r\n\r\n'
}
