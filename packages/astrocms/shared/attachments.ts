/** A file attached to an agent message, as described in the prompt. */
export interface AttachmentRef {
  name: string
  /** MIME type, or an empty string when unknown */
  type: string
  /** Absolute for uploaded files, relative to the project root for media */
  path: string
}

/** Directory holding files uploaded to the agent, inside the user's home. */
export const ATTACHMENTS_DIR = ['.astrocms', 'attachments'] as const

/** URL prefix under which uploaded attachments are served. */
export const ATTACHMENTS_URL = '/astrocms/api/claude/attachments'

const IMAGE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  avif: 'image/avif',
  ico: 'image/x-icon',
}

/** MIME type of a browser-displayable image, from its extension. */
export function imageTypeOf(name: string): string | null {
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase()
  return IMAGE_TYPES[ext] ?? null
}

const INSTRUCTIONS =
  'Files attached by the user. Open them with the Read tool. Absolute paths are temporary uploads: copy a file into the project before referencing it from the site.'

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function unescapeAttr(value: string): string {
  return value
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
}

/** Describe attachments in the prompt sent to the agent. */
export function formatAttachments(attachments: AttachmentRef[]): string {
  const lines = attachments.map(
    ({ name, type, path }) =>
      `<attachment name="${escapeAttr(name)}" type="${escapeAttr(type)}" path="${escapeAttr(path)}" />`
  )
  return ['<attachments>', INSTRUCTIONS, ...lines, '</attachments>'].join('\n')
}

/**
 * Reverse of `formatAttachments`: separate the attachments from the text the
 * user typed. Also accepts a truncated block, as found in session summaries.
 */
export function extractAttachments(text: string): {
  text: string
  attachments: AttachmentRef[]
} {
  const attachments: AttachmentRef[] = []
  const rest = text.replace(
    /\s*<attachments>\s*Files attached by the user\.[\s\S]*?(?:<\/attachments>|$)/g,
    (block) => {
      for (const [, name, type, path] of block.matchAll(
        /<attachment name="([^"]*)" type="([^"]*)" path="([^"]*)" \/>/g
      )) {
        attachments.push({
          name: unescapeAttr(name),
          type: unescapeAttr(type),
          path: unescapeAttr(path),
        })
      }
      return ''
    }
  )
  return { text: rest, attachments }
}
