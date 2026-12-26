import React, { useEffect } from 'react'
import { ThreadPrimitive, useAuiState } from '@assistant-ui/react'
import { AgentComposer } from './AgentComposer.js'
import { UserMessage } from './UserMessage.js'
import { AssistantMessage } from './AssistantMessage.js'
import { RecentConversations } from './RecentConversations.js'
import { LoadedMessages } from './LoadedMessages.js'
import { PermissionRequest } from './PermissionRequest.js'
import { AskUserQuestionRequest } from './AskUserQuestionRequest.js'
import { useAutoScroll } from '../hooks/useAutoScroll.js'
import { usePendingPermission } from '../hooks/usePendingPermission.js'
import { useInvalidateFilesOnIdle } from '../hooks/useInvalidateFilesOnIdle.js'
import type { Conversation } from '../../../api.js'

interface Props {
  loadedMessages: any[] | null
  conversations: Conversation[]
  onSelectConversation: (id: string) => void
}

export function AgentThread({
  loadedMessages,
  conversations,
  onSelectConversation,
}: Props) {
  const {
    ref: scrollRef,
    onScroll,
    scrollToBottom,
  } = useAutoScroll<HTMLDivElement>()
  const isRunning = useAuiState((s) => s.thread.isRunning)
  const { permission, clear: clearPermission } = usePendingPermission(isRunning)
  useInvalidateFilesOnIdle()

  useEffect(() => {
    scrollToBottom()
  }, [loadedMessages, scrollToBottom])

  useEffect(() => {
    if (permission) scrollToBottom()
  }, [permission, scrollToBottom])

  const hasHistory = loadedMessages && loadedMessages.length > 0

  return (
    <ThreadPrimitive.Root className="flex flex-1 flex-col overflow-hidden">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="flex-1 overflow-y-auto px-3 py-3"
      >
        {hasHistory ? (
          <LoadedMessages messages={loadedMessages} />
        ) : (
          <ThreadPrimitive.Empty>
            <RecentConversations
              conversations={conversations}
              onSelect={onSelectConversation}
            />
          </ThreadPrimitive.Empty>
        )}
        <ThreadPrimitive.Messages
          components={{
            UserMessage,
            AssistantMessage,
          }}
        />
        {permission &&
          (permission.toolName === 'AskUserQuestion' ? (
            <AskUserQuestionRequest
              permission={permission}
              onResolved={clearPermission}
            />
          ) : (
            <PermissionRequest
              permission={permission}
              onResolved={clearPermission}
            />
          ))}
        <div className="h-2" />
      </div>
      <AgentComposer />
    </ThreadPrimitive.Root>
  )
}
