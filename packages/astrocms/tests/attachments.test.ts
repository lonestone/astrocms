import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  stat,
  symlink,
  utimes,
  writeFile,
} from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import type { UIMessage } from 'ai'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { extractAttachments, formatAttachments } from '../shared/attachments.js'

describe('attachments prompt block', () => {
  it('round-trips names with special characters', () => {
    const refs = [
      { name: 'a "b" <c> & d.png', type: 'image/png', path: 'src/a&amp;.png' },
      { name: 'doc.pdf', type: 'application/pdf', path: '/tmp/x/doc.pdf' },
    ]
    expect(extractAttachments(`Hello\n${formatAttachments(refs)}`)).toEqual({
      text: 'Hello',
      attachments: refs,
    })
  })

  it('drops a truncated block', () => {
    const block = formatAttachments([{ name: 'a.png', type: '', path: 'a.png' }])
    expect(extractAttachments(`Hello\n${block.slice(0, 60)}`).text).toBe('Hello')
  })
})

describe('attachment routes and messages', () => {
  let dir: string

  beforeEach(async () => {
    dir = await realpath(await mkdtemp(join(tmpdir(), 'astrocms-att-')))
    const root = join(dir, 'site')
    await mkdir(join(dir, 'home'))
    await mkdir(join(root, 'src/content'), { recursive: true })
    await writeFile(
      join(root, 'astrocms.json'),
      JSON.stringify({ contentDir: 'src/content' })
    )
    vi.stubEnv('ASTROCMS_ROOT', root)
    vi.stubEnv('HOME', join(dir, 'home'))
    vi.resetModules()
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(dir, { recursive: true, force: true })
  })

  async function upload(name: string, content: string) {
    const { attachmentsRoutes } = await import('../backend/routes/attachments.js')
    const body = new FormData()
    body.append('file', new File([content], name))
    const res = await attachmentsRoutes.request('/', { method: 'POST', body })
    return { attachmentsRoutes, res }
  }

  async function inline(url: string, filename = 'f') {
    const { inlineAttachments } = await import('../backend/attachments.js')
    const message: UIMessage = {
      id: '1',
      role: 'user',
      parts: [
        { type: 'text', text: 'Hi' },
        { type: 'file', url, mediaType: 'image/png', filename },
      ],
    }
    return (await inlineAttachments([message]))[0].parts
  }

  it('gives the agent the absolute path of an uploaded file', async () => {
    const { res } = await upload('été 1#.png', 'data')
    const { url } = await res.json()
    const parts = await inline(`http://cms.test${url}`, 'été 1#.png')
    expect(parts).toHaveLength(2)
    const { attachments } = extractAttachments((parts[1] as any).text)
    expect(attachments[0].name).toBe('été 1#.png')
    expect(await readFile(attachments[0].path, 'utf-8')).toBe('data')
  })

  it('gives the agent the project path of a media file', async () => {
    const parts = await inline('/astrocms/content/blog/a%20b.png')
    expect(extractAttachments((parts[1] as any).text).attachments[0].path).toBe(
      'src/content/blog/a b.png'
    )
  })

  it.each([
    '/astrocms/content/..%2f..%2fsecret.png',
    '/astrocms/api/claude/attachments/nope/a.png',
    '/astrocms/api/claude/attachments/00000000-0000-0000-0000-000000000000/..%2fa',
    'data:image/png;base64,AAAA',
  ])('leaves %s untouched', async (url) => {
    expect((await inline(url))[1].type).toBe('file')
  })

  it('serves images only', async () => {
    const image = await upload('a.svg', '<svg/>')
    const page = await upload('a.html', '<script></script>')
    const prefix = '/astrocms/api/claude/attachments'
    const get = async ({ attachmentsRoutes, res }: typeof image) =>
      attachmentsRoutes.request((await res.json()).url.slice(prefix.length))

    const served = await get(image)
    expect(served.status).toBe(200)
    expect(served.headers.get('content-type')).toBe('image/svg+xml')
    expect(served.headers.get('content-security-policy')).toContain('sandbox')
    expect((await get(page)).status).toBe(404)
  })
  it('keeps uploads private to the user', async () => {
    const store = join(dir, 'home/.astrocms/attachments')
    await mkdir(store, { recursive: true })
    await chmod(store, 0o777)
    await upload('a.png', 'data')
    const [id] = await readdir(store)
    const mode = async (path: string) => (await stat(path)).mode & 0o777
    expect(await mode(store)).toBe(0o700)
    expect(await mode(join(store, id))).toBe(0o700)
    expect(await mode(join(store, id, 'a.png'))).toBe(0o600)
  })

  it('refuses symbolic links', async () => {
    const { attachmentsRoutes } = await upload('a.png', 'data')
    const store = join(dir, 'home/.astrocms/attachments')
    const [id] = await readdir(store)
    await writeFile(join(dir, 'secret'), 'secret')
    await symlink(join(dir, 'secret'), join(store, id, 'b.png'))
    expect((await attachmentsRoutes.request(`/${id}/a.png`)).status).toBe(200)
    expect((await attachmentsRoutes.request(`/${id}/b.png`)).status).toBe(404)

    await rm(store, { recursive: true })
    await symlink(join(dir, 'site'), store)
    const { attachmentsDir } = await import('../backend/attachments.js')
    await expect(attachmentsDir()).rejects.toThrow('must be a directory')
  })

  it('purges old uploads only', async () => {
    await upload('old.png', 'data')
    const store = join(dir, 'home/.astrocms/attachments')
    const [old] = await readdir(store)
    await utimes(join(store, old), 0, 0)
    await upload('new.png', 'data')
    const { purgeOldAttachments } = await import('../backend/attachments.js')
    await purgeOldAttachments()
    const left = await readdir(store)
    expect(left).toHaveLength(1)
    expect(left).not.toContain(old)
  })

  it('finds the preview of an upload from its path', async () => {
    const { res } = await upload('é 1.png', 'data')
    const { url } = await res.json()
    const parts = await inline(url, 'é 1.png')
    const [ref] = extractAttachments((parts[1] as any).text).attachments
    const { attachmentPreviewUrl } = await import(
      '../frontend/src/features/agent/utils/attachmentUrls.js'
    )
    const dirs = { contentDir: 'src/content', assetsDir: null }
    expect(attachmentPreviewUrl(ref, dirs)).toBe(url)
  })
})
