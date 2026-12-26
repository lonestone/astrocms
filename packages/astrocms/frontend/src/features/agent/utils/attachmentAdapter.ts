import type {
  AttachmentAdapter,
  CompleteAttachment,
  PendingAttachment,
} from '@assistant-ui/react'
import { uploadAttachment } from '../../../api.js'

const UNKNOWN_TYPE = 'application/octet-stream'

/** Content of an attachment: a link to the file the backend holds. */
export function attachmentContent(
  url: string,
  name: string,
  type: string
): CompleteAttachment['content'] {
  return [
    {
      type: 'file',
      data: new URL(url, window.location.origin).href,
      mimeType: type || UNKNOWN_TYPE,
      filename: name,
    },
  ]
}

async function upload(file: File): Promise<CompleteAttachment['content']> {
  return attachmentContent(await uploadAttachment(file), file.name, file.type)
}

/**
 * Uploads files as soon as they are added to the composer. Messages only
 * carry the resulting URL, which keeps them light since the whole thread is
 * sent again on every turn.
 */
export const attachmentAdapter: AttachmentAdapter = {
  accept: '*',

  async *add({ file }) {
    const attachment: PendingAttachment = {
      id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
      type: file.type.startsWith('image/') ? 'image' : 'file',
      name: file.name,
      contentType: file.type || UNKNOWN_TYPE,
      file,
      status: { type: 'running', reason: 'uploading', progress: 0 },
    }
    yield attachment
    // An error here marks the attachment as failed in the composer.
    const content = await upload(file)
    yield {
      ...attachment,
      content,
      status: { type: 'requires-action', reason: 'composer-send' },
    }
  },

  async send(attachment) {
    // Without content the first upload failed, so sending retries it.
    const content = attachment.content?.length
      ? attachment.content
      : await upload(attachment.file)
    return { ...attachment, content, status: { type: 'complete' } }
  },

  async remove() {},
}
