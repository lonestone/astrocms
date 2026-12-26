import React from 'react'
import { extractAttachments } from '../../../../../shared/attachments.js'
import { usePublicConfig } from '../../common/hooks/usePublicConfig.js'
import { DEFAULT_MEDIA_ROOT_DIRS } from '../../common/utils/mediaRoots.js'
import { attachmentPreviewUrl } from '../utils/attachmentUrls.js'
import { AttachmentChip } from './AttachmentChip.js'
import { TextBlock } from './messages/index.js'
import { cleanText } from './messages/utils.js'

/** User message read back from a saved conversation. */
export function SavedUserMessage({ text }: { text: string }) {
  const dirs = usePublicConfig() ?? DEFAULT_MEDIA_ROOT_DIRS
  const { text: typed, attachments } = extractAttachments(text)
  const cleaned = cleanText(typed)

  return (
    <>
      {attachments.length > 0 && (
        <div className="mb-1.5 ml-8 flex flex-wrap justify-end gap-1.5">
          {attachments.map((attachment, i) => (
            <AttachmentChip
              key={i}
              name={attachment.name}
              previewUrl={attachmentPreviewUrl(attachment, dirs)}
            />
          ))}
        </div>
      )}
      {cleaned && <TextBlock text={cleaned} variant="user" />}
    </>
  )
}
