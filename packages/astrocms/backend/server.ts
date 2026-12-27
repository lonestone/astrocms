import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from '@hono/node-server/serve-static'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { ROOT_DIR } from './root.js'
import { loadConfig } from './config.js'
import { treeRoutes } from './routes/tree.js'
import { fileRoutes } from './routes/file.js'
import { gitRoutes } from './routes/git.js'
import { claudeRoutes } from './routes/claude.js'
import { attachmentsRoutes } from './routes/attachments.js'
import { uploadRoutes } from './routes/upload.js'
import { componentsRoutes } from './routes/components.js'
import { configRoutes } from './routes/config.js'
import { collectionsRoutes } from './routes/collections.js'
import { authRoutes } from './routes/auth.js'
import { purgeOldAttachments } from './attachments.js'
import { authMiddleware, isAuthRequired } from './auth.js'
import { createDevProxy } from './dev-proxy.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const config = await loadConfig()

function parsePortArg(argv: string[]): number | null {
  const i = argv.indexOf('--port')
  if (i >= 0 && argv[i + 1]) return parseInt(argv[i + 1])
  const eq = argv.find((a) => a.startsWith('--port='))
  if (eq) return parseInt(eq.slice('--port='.length))
  return null
}

const port = parsePortArg(process.argv) ?? 4001

const CMS_PREFIX = '/astrocms'
const devPort = process.env.ASTROCMS_DEV_PORT

const devProxy = devPort ? createDevProxy(devPort) : null

const app = new Hono()
app.use('*', cors())

const cms = new Hono()

cms.use('/api/*', authMiddleware)
cms.route('/api/auth', authRoutes)

cms.route('/api/tree', treeRoutes)
cms.route('/api/file', fileRoutes)
cms.route('/api/git', gitRoutes)
cms.route('/api/claude/attachments', attachmentsRoutes)
cms.route('/api/claude', claudeRoutes)
cms.route('/api/upload', uploadRoutes)
cms.route('/api/components', componentsRoutes)
cms.route('/api/config', configRoutes)
cms.route('/api/collections', collectionsRoutes)

// Serve content files (images, media) from the content directory
// URL /astrocms/content/foo.jpg -> {ROOT_DIR}/{contentDir}/foo.jpg
cms.use('/content/*', authMiddleware)
cms.use(
  '/content/*',
  serveStatic({
    root: join(ROOT_DIR, config.contentDir),
    rewriteRequestPath: (path) =>
      path.replace(new RegExp(`^${CMS_PREFIX}/content/`), '/'),
  })
)

// Serve static assets from assetsDir if configured
// URL /astrocms/assets/foo.jpg -> {ROOT_DIR}/{assetsDir}/foo.jpg
if (config.assetsDir) {
  cms.use('/assets/*', authMiddleware)
  cms.use(
    '/assets/*',
    serveStatic({
      root: join(ROOT_DIR, config.assetsDir),
      rewriteRequestPath: (path) =>
        path.replace(new RegExp(`^${CMS_PREFIX}/assets/`), '/'),
    })
  )
}

const isDev = process.env.ASTROCMS_DEV === '1'

if (!isDev) {
  // Serve CMS frontend (built files in dist/) scoped under /astrocms
  cms.use(
    '/*',
    serveStatic({
      root: join(__dirname, '..', 'dist'),
      rewriteRequestPath: (path) =>
        path.replace(new RegExp(`^${CMS_PREFIX}`), '') || '/',
    })
  )

  // SPA fallback: serve index.html for all non-matched CMS routes
  cms.get(
    '*',
    serveStatic({ root: join(__dirname, '..', 'dist'), path: 'index.html' })
  )
}

app.route(CMS_PREFIX, cms)

if (devProxy) {
  // Pass-through proxy to the website dev server for any path outside /astrocms
  app.all('*', devProxy.handleRequest)
} else {
  app.get('/', (c) => c.redirect(`${CMS_PREFIX}/`))
}

const requestedPort = port

function tryListen(port: number, maxAttempts = 10): void {
  const server = serve({ fetch: app.fetch, port })
  if (devProxy) server.on('upgrade', devProxy.handleUpgrade)
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE' && maxAttempts > 1) {
      console.warn(`Port ${port} is in use, trying ${port + 1}...`)
      tryListen(port + 1, maxAttempts - 1)
    } else {
      throw err
    }
  })
  server.on('listening', () => {
    console.log(`AstroCMS running on http://localhost:${port}${CMS_PREFIX}`)
    console.log(`Project root: ${ROOT_DIR}`)
    if (devPort) {
      console.log(`Proxying root to dev server on port ${devPort}`)
    }
    if (!isAuthRequired()) {
      console.warn(
        'ASTROCMS_PASSWORD is not set: anyone who can reach this port can edit files and run code. Set it before exposing AstroCMS to a network.'
      )
    }
  })
}

tryListen(requestedPort)

purgeOldAttachments().catch((error) => {
  console.warn('Could not clean up old attachments:', error)
})
