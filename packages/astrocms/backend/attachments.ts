import { randomUUID } from 'crypto'
import { mkdir, realpath, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join, relative, resolve, sep } from 'path'
import type { UIMessage } from 'ai'
import {
  ATTACHMENTS_DIR_NAME,
  ATTACHMENTS_URL,
  formatAttachments,
  type AttachmentRef,
} from '../shared/attachments.js'
import { ROOT_DIR } from './root.js'
import { resolveRootDir } from './roots.js'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/**
 * Directory holding the files uploaded to the agent. It sits outside the
 * project so attachments never show up in git or in the content tree.
 */
export async function attachmentsDir(): Promise<string> {
  const dir = join(await realpath(tmpdir()), ATTACHMENTS_DIR_NAME)
  await mkdir(dir, { recursive: true, mode: 0o700 })
  return dir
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
  await mkdir(join(path, '..'))
  await writeFile(path, Buffer.from(await file.arrayBuffer()))
  return `${ATTACHMENTS_URL}/${id}/${encodeURIComponent(file.name)}`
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
