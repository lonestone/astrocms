import {
  ATTACHMENTS_DIR,
  ATTACHMENTS_URL,
  imageTypeOf,
  type AttachmentRef,
} from '../../../../../shared/attachments.js'
import type { MediaRoot } from '../../../api.js'
import {
  mediaPreviewUrl,
  splitProjectPath,
  type MediaRootDirs,
} from '../../common/utils/mediaRoots.js'

const UPLOADED = new RegExp(
  `[/\\\\]\\${ATTACHMENTS_DIR.join('[/\\\\]')}[/\\\\]([0-9a-f-]{36})[/\\\\]([^/\\\\]+)$`
)

/** URL identifying a media library file attached to a message. */
export function mediaAttachmentUrl(root: MediaRoot, path: string): string {
  return mediaPreviewUrl(root, path.split('/').map(encodeURIComponent).join('/'))
}

/**
 * Thumbnail URL of an attachment read back from a saved conversation, or null
 * when it is not an image.
 */
export function attachmentPreviewUrl(
  { name, path }: AttachmentRef,
  dirs: MediaRootDirs
): string | null {
  if (!imageTypeOf(name)) return null
  const uploaded = path.match(UPLOADED)
  if (uploaded) {
    return `${ATTACHMENTS_URL}/${uploaded[1]}/${encodeURIComponent(uploaded[2])}`
  }
  const media = splitProjectPath(dirs, path)
  return media && mediaAttachmentUrl(media.root, media.path)
}
