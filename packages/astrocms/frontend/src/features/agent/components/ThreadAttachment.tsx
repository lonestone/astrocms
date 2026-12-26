import React from 'react'
import type { Attachment } from '@assistant-ui/react'
import { imageTypeOf } from '../../../../../shared/attachments.js'
import { AttachmentChip } from './AttachmentChip.js'

interface Props {
  attachment: Attachment
  onRemove?: () => void
}

/** Attachment held by the assistant-ui runtime (composer or live message). */
export function ThreadAttachment({ attachment, onRemove }: Props) {
  const { name, content, status } = attachment
  const part = content?.[0]
  const url =
    part?.type === 'file'
      ? part.data
      : part?.type === 'image'
        ? part.image
        : null

  return (
    <AttachmentChip
      name={name}
      previewUrl={imageTypeOf(name) ? url : null}
      uploading={status.type === 'running'}
      error={
        status.type === 'incomplete'
          ? (status.message ?? 'Upload failed')
          : undefined
      }
      onRemove={onRemove}
    />
  )
}
