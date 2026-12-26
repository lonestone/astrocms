import { randomUUID } from 'crypto'
import { constants } from 'fs'
import {
  chmod,
  lstat,
  mkdir,
  open,
  readdir,
  realpath,
  rm,
  writeFile,
} from 'fs/promises'
import { homedir } from 'os'
import { join, relative, resolve, sep } from 'path'
import type { UIMessage } from 'ai'
import {
  ATTACHMENTS_DIR,
  ATTACHMENTS_URL,
  formatAttachments,
  type AttachmentRef,
} from '../shared/attachments.js'
import { ROOT_DIR } from './root.js'
import { resolveRootDir } from './roots.js'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

/** Create a directory only its owner can access, or check an existing one. */
async function ensurePrivateDir(dir: string): Promise<void> {
  await mkdir(dir, { mode: 0o700 }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EEXIST') throw error
  })
  const stats = await lstat(dir)
  const uid = process.getuid?.()
  if (!stats.isDirectory() || (uid !== undefined && stats.uid !== uid)) {
    throw new Error(`${dir} must be a directory owned by the current user`)
  }
  if (uid !== undefined && stats.mode & 0o077) await chmod(dir, 0o700)
}

/**
 * Directory holding the files uploaded to the agent. It sits outside the
 * project so attachments never show up in git or in the content tree, and in
 * the user's home rather than the shared temporary directory so that other
 * users of the machine cannot read or replace them.
 */
export async function attachmentsDir(): Promise<string> {
  let dir = await realpath(homedir())
  for (const name of ATTACHMENTS_DIR) {
    dir = join(dir, name)
    await ensurePrivateDir(dir)
  }
  return dir
}

/** Delete the uploads that are older than 30 days. */
export async function purgeOldAttachments(): Promise<void> {
  const dir = await attachmentsDir()
  for (const id of await readdir(dir)) {
    if (!UUID.test(id)) continue
    const path = join(dir, id)
    const { mtimeMs } = await lstat(path)
    if (Date.now() - mtimeMs > MAX_AGE_MS) {
      await rm(path, { recursive: true, force: true })
    }
  }
}

function isValidName(name: string): boolean {
  return !!name && name !== '.' && name !== '..' && !/[/\\\0]/.test(name)
}

/** Absolute path of an uploaded attachment, or null when the ids are invalid. */
export async function uploadedAttachmentPath(
  id: string,
  name: string
): Promise<string | null> {
  if (!UUID.test(id) || !isValidName(name)) return null
  return join(await attachmentsDir(), id, name)
}

/** Store an uploaded file and return the URL that identifies it. */
export async function saveAttachment(file: File): Promise<string | null> {
  const id = randomUUID()
  const path = await uploadedAttachmentPath(id, file.name)
  if (!path) return null
  await mkdir(join(path, '..'), { mode: 0o700 })
  await writeFile(path, Buffer.from(await file.arrayBuffer()), {
    flag: 'wx',
    mode: 0o600,
  })
  return `${ATTACHMENTS_URL}/${id}/${encodeURIComponent(file.name)}`
}

/** Content of an uploaded attachment. Symbolic links are refused. */
export async function readAttachment(
  id: string,
  name: string
): Promise<Uint8Array<ArrayBuffer> | null> {
  const path = await uploadedAttachmentPath(id, name)
  if (!path) return null
  try {
    if ((await realpath(path)) !== path) return null
    // O_NOFOLLOW does not exist on Windows
    const handle = await open(
      path,
      constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0)
    )
    try {
      return new Uint8Array(await handle.readFile())
    } finally {
      await handle.close()
    }
  } catch {
    return null
  }
}

/**
 * Path the agent should use for an attachment URL: absolute for an uploaded
 * file, relative to the project root for a file from the media library.
 * Returns null for any other URL.
 */
async function resolveAttachmentUrl(url: string): Promise<string | null> {
  let pathname: string
  try {
    pathname = decodeURIComponent(new URL(url, 'http://localhost').pathname)
  } catch {
    return null
  }

  if (pathname.startsWith(`${ATTACHMENTS_URL}/`)) {
    const [id, ...name] = pathname.slice(ATTACHMENTS_URL.length + 1).split('/')
    return uploadedAttachmentPath(id, name.join('/'))
  }

  for (const root of ['content', 'assets'] as const) {
    const prefix = `/astrocms/${root}/`
    if (!pathname.startsWith(prefix)) continue
    const rootDir = await resolveRootDir(root)
    if (!rootDir) return null
    const path = resolve(rootDir, pathname.slice(prefix.length))
    if (!path.startsWith(rootDir + sep)) return null
    return relative(ROOT_DIR, path).split(sep).join('/')
  }
  return null
}

/**
 * Replace attachment file parts with a text description of their paths. The
 * Claude Code provider only forwards inline images, whereas a path works for
 * any file type and lets the agent copy the file into the site.
 */
export async function inlineAttachments(
  messages: UIMessage[]
): Promise<UIMessage[]> {
  return Promise.all(
    messages.map(async (message) => {
      if (message.role !== 'user') return message
      const refs: AttachmentRef[] = []
      const parts: UIMessage['parts'] = []
      for (const part of message.parts) {
        const path =
          part.type === 'file' ? await resolveAttachmentUrl(part.url) : null
        if (part.type === 'file' && path) {
          refs.push({
            name: part.filename ?? path.slice(path.lastIndexOf('/') + 1),
            type: part.mediaType,
            path,
          })
        } else {
          parts.push(part)
        }
      }
      if (refs.length === 0) return message
      parts.push({ type: 'text', text: formatAttachments(refs) })
      return { ...message, parts }
    })
  )
}
