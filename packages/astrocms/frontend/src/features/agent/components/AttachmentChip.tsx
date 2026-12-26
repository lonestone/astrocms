import React, { useState } from 'react'
import { TbAlertTriangle, TbFile, TbLoader2, TbX } from 'react-icons/tb'

interface Props {
  name: string
  /** Thumbnail URL, for images */
  previewUrl?: string | null
  uploading?: boolean
  error?: string
  onRemove?: () => void
}

/** Compact representation of an attached file, with a thumbnail for images. */
export function AttachmentChip({
  name,
  previewUrl,
  uploading,
  error,
  onRemove,
}: Props) {
  // Uploads are temporary, so an old conversation may point to a missing file
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const showPreview = previewUrl && previewUrl !== brokenUrl

  return (
    <div
      title={error ? `${name}: ${error}` : name}
      className={`flex h-9 max-w-44 items-center gap-1.5 rounded-md border p-1 text-xs ${
        error
          ? 'border-danger bg-danger-soft text-danger-text'
          : 'border-border bg-surface-inset text-text-secondary'
      }`}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md">
        {uploading ? (
          <TbLoader2 size={16} className="animate-spin" aria-label="Uploading" />
        ) : error ? (
          <TbAlertTriangle size={16} aria-label={error} />
        ) : showPreview ? (
          <img
            src={previewUrl}
            alt=""
            onError={() => setBrokenUrl(previewUrl)}
            className="h-full w-full object-cover"
          />
        ) : (
          <TbFile size={16} />
        )}
      </span>
      <span className="min-w-0 truncate pr-1">{name}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${name}`}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md cursor-pointer transition-colors hover:bg-surface-hover hover:text-text"
        >
          <TbX size={14} />
        </button>
      )}
    </div>
  )
}
