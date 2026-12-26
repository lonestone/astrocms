import React, { useCallback } from 'react'
import { ComposerPrimitive, useAui, useAuiState } from '@assistant-ui/react'
import { TbArrowUp, TbPlayerStopFilled } from 'react-icons/tb'
import { AttachButton } from './AttachButton.js'
import { PermissionModeButton } from './PermissionModeButton.js'
import { ThreadAttachment } from './ThreadAttachment.js'

export function AgentComposer() {
  const isRunning = useAuiState((s) => s.thread.isRunning)
  const aui = useAui()
  const handleStop = useCallback(() => {
    aui.thread().cancelRun()
  }, [aui])

  return (
    <ComposerPrimitive.AttachmentDropzone className="group shrink-0 border-t border-border bg-surface p-3">
      <ComposerPrimitive.Root className="flex flex-col rounded-panel border border-border bg-surface-raised transition-colors duration-150 focus-within:border-accent focus-within:ring-2 focus-within:ring-ring group-data-[dragging]:border-accent group-data-[dragging]:bg-accent-soft">
        <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto px-2 pt-2 empty:hidden">
          <ComposerPrimitive.Attachments>
            {({ attachment }) => (
              <ThreadAttachment
                attachment={attachment}
                onRemove={() =>
                  void aui.composer().attachment({ id: attachment.id }).remove()
                }
              />
            )}
          </ComposerPrimitive.Attachments>
        </div>
        <ComposerPrimitive.Input
          placeholder="Ask Claude to edit, create or review content"
          className="max-h-40 min-h-16 w-full resize-none bg-transparent px-3 pt-2.5 pb-1 text-base leading-6 text-text outline-none placeholder:text-text-faint"
          rows={3}
          autoFocus
        />
        <div className="flex items-center gap-1 px-2 pb-2">
          <AttachButton />
          <PermissionModeButton />
          {isRunning ? (
            <button
              type="button"
              onClick={handleStop}
              className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md bg-danger-soft px-3 text-xs font-medium text-danger-text cursor-pointer transition-colors hover:bg-danger hover:text-white"
              aria-label="Stop generation"
            >
              <TbPlayerStopFilled size={14} />
              Stop
            </button>
          ) : (
            <ComposerPrimitive.Send
              title="Enter to send, Shift + Enter for a new line"
              className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent text-accent-fg transition-colors enabled:hover:bg-accent-hover enabled:cursor-pointer disabled:opacity-40"
              aria-label="Send"
            >
              <TbArrowUp size={16} />
            </ComposerPrimitive.Send>
          )}
        </div>
      </ComposerPrimitive.Root>
    </ComposerPrimitive.AttachmentDropzone>
  )
}
