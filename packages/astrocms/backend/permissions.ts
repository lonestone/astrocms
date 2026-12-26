import type { CanUseTool } from 'ai-sdk-provider-claude-code'
import type { PermissionMode } from '../shared/permissionModes.js'
import { loadConfig } from './config.js'

type PermissionResult = Awaited<ReturnType<CanUseTool>>

// Tools that are auto-allowed (no permission prompt).
// Bash commands use the Claude Code rule syntax: "Bash(ls:*)" allows any `ls ...`.
const editTools = [
  'Read',
  'Edit',
  'Write',
  'Grep',
  'Glob',
  'Agent',
  'TodoWrite',
  'NotebookEdit',
  'Bash(ls:*)',
  'Bash(find:*)',
  'Bash(git:*)',
  'Bash(mkdir:*)',
  'Bash(cd * && git commit*)',
  'Bash(cd * && git push*)',
]

// PR-based edits: the agent must never push. Pushing is a deliberate user
// action in the review UI that opens (or reuses) a pull request, so it is
// dropped here entirely — which also removes any path to pushing the base
// branch. The agent can still inspect, stage and commit on the working branch.
const prModeAllowedTools = [
  'Read',
  'Edit',
  'Write',
  'Grep',
  'Glob',
  'Agent',
  'TodoWrite',
  'NotebookEdit',
  'Bash(ls:*)',
  'Bash(find:*)',
  'Bash(mkdir:*)',
  'Bash(git status:*)',
  'Bash(git diff:*)',
  'Bash(git add:*)',
  'Bash(git commit:*)',
  'Bash(git log:*)',
]

// Modes where every change needs an approval. Claude Code recognizes read-only
// commands (ls, git status) by itself, so no Bash rule is needed here.
const readOnlyTools = ['Read', 'Grep', 'Glob', 'Agent', 'TodoWrite']

// --- Queue of requests waiting for the user ---

export interface PendingPermission {
  id: string
  toolName: string
  input: Record<string, unknown>
  title?: string
  decisionReason?: string
  resolve: (result: PermissionResult) => void
}

type Listener = (perm: PendingPermission) => void

// Parallel tool calls can ask at the same time. The UI shows the oldest one.
let queue: PendingPermission[] = []
let idCounter = 0
const listeners = new Set<Listener>()

function notifyFirst() {
  if (queue.length === 0) return
  for (const listener of listeners) listener(queue[0])
}

function remove(id: string): PendingPermission | undefined {
  const index = queue.findIndex((perm) => perm.id === id)
  if (index < 0) return undefined
  const [perm] = queue.splice(index, 1)
  if (index === 0) notifyFirst()
  return perm
}

/** Calls the listener with the current request, if any, then with each next one. */
export function subscribeToPermissions(listener: Listener): () => void {
  listeners.add(listener)
  if (queue.length > 0) listener(queue[0])
  return () => listeners.delete(listener)
}

export function cancelPendingPermissions() {
  const stale = queue
  queue = []
  for (const perm of stale) {
    perm.resolve({ behavior: 'deny', message: 'Request cancelled' })
  }
}

/** Returns false when the request no longer exists. */
export function respondToPermission(
  id: string,
  response: {
    allow: boolean
    message?: string
    updatedInput?: Record<string, unknown>
  }
): boolean {
  const perm = remove(id)
  if (!perm) return false

  if (!response.allow) {
    perm.resolve({
      behavior: 'deny',
      message: response.message || 'User denied permission',
    })
    return true
  }

  const { updatedInput } = response
  perm.resolve({
    behavior: 'allow',
    updatedInput:
      updatedInput && typeof updatedInput === 'object'
        ? updatedInput
        : perm.input,
    // Approving a plan lets the agent carry it out
    ...(perm.toolName === 'ExitPlanMode' && {
      updatedPermissions: [
        { type: 'setMode', mode: 'acceptEdits', destination: 'session' },
      ],
    }),
  })
  return true
}

const askUser: CanUseTool = (toolName, input, options) =>
  new Promise((resolve) => {
    const perm: PendingPermission = {
      id: String(++idCounter),
      toolName,
      input,
      title: options.title,
      decisionReason: options.decisionReason,
      resolve,
    }
    queue.push(perm)
    options.signal.addEventListener('abort', () => {
      if (remove(perm.id)) {
        resolve({ behavior: 'deny', message: 'Request cancelled' })
      }
    })
    if (queue[0] === perm) notifyFirst()
  })

// --- Modes ---

/** Requests that reach the user even when permissions are bypassed. */
function needsUser(
  toolName: string,
  input: Record<string, unknown>,
  prMode: boolean
): boolean {
  if (toolName === 'AskUserQuestion' || toolName === 'ExitPlanMode') return true
  // With PR-based edits, pushing stays a deliberate user action
  return prMode && toolName === 'Bash' && /\bpush\b/.test(String(input.command))
}

/** Claude Code settings that apply a permission mode. */
export async function permissionSettings(mode: PermissionMode): Promise<{
  allowedTools: string[]
  permissionMode: 'default' | 'plan'
  canUseTool: CanUseTool
}> {
  const prMode = (await loadConfig()).git?.prBasedEdits ?? false
  const autoTools = prMode ? prModeAllowedTools : editTools

  switch (mode) {
    case 'default':
      return {
        allowedTools: readOnlyTools,
        permissionMode: 'default',
        canUseTool: askUser,
      }
    case 'plan':
      return {
        allowedTools: readOnlyTools,
        permissionMode: 'plan',
        canUseTool: askUser,
      }
    case 'acceptEdits':
      return {
        allowedTools: autoTools,
        permissionMode: 'default',
        canUseTool: askUser,
      }
    case 'bypassPermissions':
      // Approved here rather than with Claude Code's own bypass mode, which
      // refuses to run as root and therefore in the Docker image.
      return {
        allowedTools: autoTools,
        permissionMode: 'default',
        canUseTool: async (toolName, input, options) =>
          needsUser(toolName, input, prMode)
            ? askUser(toolName, input, options)
            : { behavior: 'allow', updatedInput: input },
      }
  }
}
