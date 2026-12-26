import { Hono } from 'hono'
import { imageTypeOf } from '../../shared/attachments.js'
import { readAttachment, saveAttachment } from '../attachments.js'

export const attachmentsRoutes = new Hono()

// Upload a file for the agent. Stored in the user's home, outside the project.
attachmentsRoutes.post('/', async (c) => {
  const formData = await c.req.formData()
  const file = formData.get('file')
  if (!(file instanceof File)) return c.json({ error: 'Missing file' }, 400)

  const url = await saveAttachment(file)
  if (!url) return c.json({ error: 'Invalid file name' }, 400)
  return c.json({ url })
})

// Preview an uploaded image. Other types are never served: this origin also
// hosts the CMS, so an uploaded HTML page must not run here.
attachmentsRoutes.get('/:id/:name', async (c) => {
  const name = c.req.param('name')
  const type = imageTypeOf(name)
  const content = type && (await readAttachment(c.req.param('id'), name))
  if (!content) return c.json({ error: 'Not found' }, 404)

  return c.body(content, 200, {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy':
      "sandbox; default-src 'none'; style-src 'unsafe-inline'",
    'Cache-Control': 'private, max-age=31536000, immutable',
  })
})
