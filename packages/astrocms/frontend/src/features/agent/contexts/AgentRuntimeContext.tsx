import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AssistantRuntimeProvider, useAui, useAuiState } from '@assistant-ui/react'
import {
  useChatRuntime,
  AssistantChatTransport,
} from '@assistant-ui/react-ai-sdk'
import {
  deleteConversation as deleteConversationRequest,
  fetchConversations,
  fetchConversationMessages,
  fetchClaudeStatus,
  type ClaudeStatus,
  type Conversation,
} from '../../../api.js'
import {
  usePermissionMode,
  type PermissionModeState,
} from '../hooks/usePermissionMode.js'
import { attachmentAdapter } from '../utils/attachmentAdapter.js'

const SESSION_STORAGE_KEY = 'cms-agent-session-id'

function readStoredSessionId(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredSessionId(value: string | null) {
  try {
    if (value === null) localStorage.removeItem(SESSION_STORAGE_KEY)
    else localStorage.setItem(SESSION_STORAGE_KEY, value)
  } catch {}
}

interface AgentRuntimeContextValue extends PermissionModeState {
  status: ClaudeStatus | undefined
  statusLoading: boolean
  isAuthenticated: boolean
  refetchStatus: () => void
  sessionId: string | null
  loadedMessages: any[] | null
  conversations: Conversation[]
  startNewConversation: () => void
  selectConversation: (id: string) => Promise<void>
  deleteConversation: (id: string) => Promise<void>
  sendPrompt: (prompt: string) => void
  sendInNewConversation: (prompt: string) => Promise<void>
  requestOpen: () => void
  isRunning: boolean
}

const AgentRuntimeContext = createContext<AgentRuntimeContextValue | null>(null)

export function useAgentRuntime() {
  const ctx = useContext(AgentRuntimeContext)
  if (!ctx) {
    throw new Error('useAgentRuntime must be used inside AgentRuntimeProvider')
  }
  return ctx
}

interface Props {
  children: React.ReactNode
  onRequestOpen: () => void
}

export function AgentRuntimeProvider({ children, onRequestOpen }: Props) {
  const [sessionId, setSessionId] = useState<string | null>(() =>
    readStoredSessionId()
  )
  const [loadedMessages, setLoadedMessages] = useState<any[] | null>(null)

  const {
    data: status,
    isLoading: statusLoading,
    refetch,
  } = useQuery({
    queryKey: ['claude-status'],
    queryFn: () => fetchClaudeStatus(),
    retry: false,
    staleTime: 60_000,
  })

  const isAuthenticated = status?.authenticated === true

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => fetchConversations(20),
    enabled: isAuthenticated,
  })

  useEffect(() => {
    if (!sessionId || !isAuthenticated || loadedMessages !== null) return
    let cancelled = false
    fetchConversationMessages(sessionId).then((messages) => {
      if (!cancelled) setLoadedMessages(messages)
    })
    return () => {
      cancelled = true
    }
  }, [sessionId, isAuthenticated, loadedMessages])

  const { permissionMode, setPermissionMode } = usePermissionMode()
  const permissionModeRef = useRef(permissionMode)
  permissionModeRef.current = permissionMode

  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: sessionId
          ? `/astrocms/api/claude/chat?sessionId=${encodeURIComponent(sessionId)}`
          : '/astrocms/api/claude/chat',
        body: () => ({ permissionMode: permissionModeRef.current }),
      }),
    [sessionId]
  )

  const runtime = useChatRuntime({
    transport,
    adapters: { attachments: attachmentAdapter },
  })

  const resetSession = useCallback(() => {
    setSessionId(null)
    setLoadedMessages(null)
    writeStoredSessionId(null)
  }, [])

  const selectConversation = useCallback(async (id: string) => {
    setSessionId(id)
    writeStoredSessionId(id)
    const messages = await fetchConversationMessages(id)
    setLoadedMessages(messages)
  }, [])

  const queryClient = useQueryClient()
  const deleteConversation = useCallback(
    async (id: string) => {
      await deleteConversationRequest(id)
      queryClient.setQueryData<Conversation[]>(['conversations'], (prev) =>
        prev?.filter((conversation) => conversation.id !== id)
      )
      if (id === sessionId) resetSession()
    },
    [queryClient, sessionId, resetSession]
  )

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <AgentRuntimeBridge
        status={status}
        statusLoading={statusLoading}
        isAuthenticated={isAuthenticated}
        refetchStatus={refetch}
        sessionId={sessionId}
        loadedMessages={loadedMessages}
        conversations={conversations}
        resetSession={resetSession}
        selectConversation={selectConversation}
        deleteConversation={deleteConversation}
        permissionMode={permissionMode}
        setPermissionMode={setPermissionMode}
        onRequestOpen={onRequestOpen}
      >
        {children}
      </AgentRuntimeBridge>
    </AssistantRuntimeProvider>
  )
}

interface BridgeProps extends PermissionModeState {
  children: React.ReactNode
  status: ClaudeStatus | undefined
  statusLoading: boolean
  isAuthenticated: boolean
  refetchStatus: () => void
  sessionId: string | null
  loadedMessages: any[] | null
  conversations: Conversation[]
  resetSession: () => void
  selectConversation: (id: string) => Promise<void>
  deleteConversation: (id: string) => Promise<void>
  onRequestOpen: () => void
}

function AgentRuntimeBridge({
  children,
  status,
  statusLoading,
  isAuthenticated,
  refetchStatus,
  sessionId,
  loadedMessages,
  conversations,
  resetSession,
  selectConversation,
  deleteConversation,
  permissionMode,
  setPermissionMode,
  onRequestOpen,
}: BridgeProps) {
  const aui = useAui()
  const isRunning = useAuiState((s) => s.thread.isRunning)
  const requestOpenRef = useRef(onRequestOpen)
  requestOpenRef.current = onRequestOpen

  const startNewConversation = useCallback(() => {
    resetSession()
    // Reset the assistant-ui thread state so existing messages don't
    // carry over into the next send. Without this, switching sessionId
    // alone isn't enough — aui keeps the thread populated.
    aui.threads().switchToNewThread()
  }, [aui, resetSession])

  const sendPrompt = useCallback(
    (prompt: string) => {
      const text = prompt.trim()
      if (!text) return
      requestOpenRef.current()
      aui.thread().append(text)
    },
    [aui]
  )

  // Force a brand-new thread and send a prompt atomically. Calling
  // `startNewConversation()` followed by `sendPrompt()` synchronously can
  // race with the assistant-ui thread switch — the append then lands on
  // the outgoing thread. Awaiting `switchToNewThread` before `append`
  // guarantees the message opens a fresh Claude session every time.
  const sendInNewConversation = useCallback(
    async (prompt: string) => {
      const text = prompt.trim()
      if (!text) return
      requestOpenRef.current()
      resetSession()
      await aui.threads().switchToNewThread()
      aui.thread().append(text)
    },
    [aui, resetSession]
  )

  const requestOpen = useCallback(() => {
    requestOpenRef.current()
  }, [])

  const value = useMemo<AgentRuntimeContextValue>(
    () => ({
      status,
      statusLoading,
      isAuthenticated,
      refetchStatus,
      sessionId,
      loadedMessages,
      conversations,
      startNewConversation,
      selectConversation,
      deleteConversation,
      permissionMode,
      setPermissionMode,
      sendPrompt,
      sendInNewConversation,
      requestOpen,
      isRunning,
    }),
    [
      status,
      statusLoading,
      isAuthenticated,
      refetchStatus,
      sessionId,
      loadedMessages,
      conversations,
      startNewConversation,
      selectConversation,
      deleteConversation,
      permissionMode,
      setPermissionMode,
      sendPrompt,
      sendInNewConversation,
      requestOpen,
      isRunning,
    ]
  )

  return (
    <AgentRuntimeContext.Provider value={value}>
      {children}
    </AgentRuntimeContext.Provider>
  )
}
