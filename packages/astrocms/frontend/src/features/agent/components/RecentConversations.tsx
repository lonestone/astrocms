import React, { useState } from 'react'
import { TbHistory, TbTrash } from 'react-icons/tb'
import { extractAttachments } from '../../../../../shared/attachments.js'
import type { Conversation } from '../../../api.js'
import { IconButton } from '../../common/components/IconButton.js'
import { ConfirmDialog } from '../../file/components/ConfirmDialog.js'
import { stripRolePrefix } from './messages/utils.js'

interface Props {
  conversations: Conversation[]
  onSelect: (id: string) => void
  onDelete: (id: string) => Promise<void>
}

function labelOf(conv: Conversation): string {
  const { text } = extractAttachments(conv.customTitle || conv.summary)
  return stripRolePrefix(text).trim() || 'Attached files'
}

export function RecentConversations({
  conversations,
  onSelect,
  onDelete,
}: Props) {
  const [expanded, setExpanded] = useState(false)
  const [deleting, setDeleting] = useState<Conversation | null>(null)

  const visible = expanded ? conversations : conversations.slice(0, 3)

  if (visible.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
        <p className="text-ui font-medium text-text">Start a conversation</p>
        <p className="text-xs text-text-muted">
          Ask for a new page, a rewrite, a translation, or a review of your
          pending changes.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1 py-1">
      <div className="mb-1 flex items-center gap-1.5 px-2 text-xs font-medium text-text-muted">
        <TbHistory size={14} />
        Recent conversations
      </div>
      {visible.map((conv) => {
        const label = labelOf(conv)
        return (
          <div
            key={conv.id}
            className="group flex items-start rounded-md transition-colors duration-100 hover:bg-surface-hover"
          >
            <button
              type="button"
              onClick={() => onSelect(conv.id)}
              className="min-w-0 flex-1 rounded-md px-2 py-1.5 text-left cursor-pointer"
              aria-label={`Resume: ${label.slice(0, 50)}`}
            >
              <div className="line-clamp-2 text-ui leading-relaxed text-text">
                {label}
              </div>
            </button>
            <IconButton
              label={`Delete: ${label.slice(0, 50)}`}
              size="sm"
              tone="danger"
              onClick={() => setDeleting(conv)}
              className="m-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
            >
              <TbTrash size={15} />
            </IconButton>
          </div>
        )
      })}
      {!expanded && conversations.length > 3 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="self-start rounded-md px-2 py-1 text-xs text-accent-text cursor-pointer hover:underline"
          aria-label="Show more conversations"
        >
          Show all ({conversations.length})
        </button>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete conversation"
          message={`"${labelOf(deleting)}" will be permanently deleted. Changes made to your files are kept.`}
          confirmLabel="Delete"
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            await onDelete(deleting.id)
            setDeleting(null)
          }}
        />
      )}
    </div>
  )
}
