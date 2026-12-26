const BASE = '/astrocms/api'

const AUTH_EVENT = 'astrocms-auth-required'

export function onAuthRequired(listener: () => void): () => void {
  window.addEventListener(AUTH_EVENT, listener)
  return () => window.removeEventListener(AUTH_EVENT, listener)
}

async function authFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const res = await fetch(`${BASE}${path}`, init)
  if (res.status === 401) {
    window.dispatchEvent(new Event(AUTH_EVENT))
  }
  return res
}

export interface AuthStatus {
  required: boolean
  authenticated: boolean
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const res = await authFetch(`/auth/status`)
  return res.json()
}

export async function login(
  password: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await authFetch(`/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    return { ok: false, error: data?.error ?? 'Login failed' }
  }
  return { ok: true }
}

export async function logout(): Promise<void> {
  await authFetch('/auth/logout', { method: 'POST' })
}

export interface PublicConfig {
  devServer: boolean
  /** Content directory, relative to the project root */
  contentDir: string
  /** Assets directory, relative to the project root (null when unset) */
  assetsDir: string | null
}

/** Directories the CMS can browse: content (always) and assets (optional). */
export type MediaRoot = 'content' | 'assets'

export async function fetchPublicConfig(): Promise<PublicConfig> {
  const res = await authFetch(`/config`)
  return res.json()
}

export interface TreeNode {
  name: string
  path: string
  type: 'file' | 'directory'
  children?: TreeNode[]
  data?: Record<string, unknown>
}

export interface GitFile {
  status: string
  staged: boolean
  path: string
}

export interface GitPr {
  number: number
  title: string
  url: string
}

/** Git + PR state, present in /status when PR-based edits are enabled. */
export interface GitBranchInfo {
  prMode: boolean
  currentBranch: string
  baseBranch: string
  onBaseBranch: boolean
  aheadOfBase: number
  behindBase: number
  /**
   * Commits not yet on the remote working branch. Drives the push
   * affordance: aheadOfBase stays > 0 until the PR merges, so it cannot
   * tell us whether there is anything left to push. 0 on the base branch.
   */
  unpushed: number
  /** Subject of HEAD; offered as the default PR title. */
  lastCommitSubject: string
  openPr: GitPr | null
  openPrError?: string
}

export async function fetchTree(
  includes: { pattern: string; fields: string[] }[] = [],
  root: MediaRoot = 'content'
): Promise<TreeNode[]> {
  const params = includes.map(
    ({ pattern, fields }) =>
      `include=${encodeURIComponent(`${pattern}:${fields.join(',')}`)}`
  )
  if (root !== 'content') params.push(`root=${root}`)
  const qs = params.join('&')
  const res = await authFetch(qs ? `/tree?${qs}` : `/tree`)
  return res.json()
}

export interface FrontmatterFieldSchema extends Omit<PropSchema, 'itemSchema'> {
  required?: boolean
  children?: FrontmatterFieldSchema[]
  itemSchema?: FrontmatterFieldSchema[]
}

export interface FileResponse {
  path: string
  content: string
}

export async function fetchFile(path: string): Promise<FileResponse> {
  const res = await authFetch(`/file?path=${encodeURIComponent(path)}`)
  if (!res.ok) throw new Error(`File not found: ${path}`)
  return res.json()
}

export async function saveFile(
  path: string,
  content: string
): Promise<{ ok: boolean }> {
  const res = await authFetch(`/file`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, content }),
  })
  return res.json()
}

export interface GitStatusResponse {
  files: GitFile[]
  remote?: RemoteStatus
  branch?: GitBranchInfo
}

/**
 * `force` makes the backend run a fresh remote check (git fetch + open-PR
 * lookup) before answering, bypassing its 60 s throttle. Used by the review
 * UI's refresh button so external changes (merged PR, push to main) show up
 * immediately.
 */
export async function fetchGitStatus(
  force = false
): Promise<GitStatusResponse> {
  const res = await authFetch(`/git/status${force ? '?force=1' : ''}`)
  return res.json()
}

export async function fetchGitDiffs(): Promise<{
  diffs: Record<string, string>
}> {
  const res = await authFetch(`/git/diffs`)
  return res.json()
}

export async function gitCommit(
  message: string,
  push = false
): Promise<{ ok: boolean; commit?: string; error?: string }> {
  const res = await authFetch(`/git/commit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, push }),
  })
  return res.json()
}

export async function gitStage(paths: string[]): Promise<{ ok: boolean }> {
  const res = await authFetch(`/git/stage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paths }),
  })
  return res.json()
}

export async function gitUnstage(paths: string[]): Promise<{ ok: boolean }> {
  const res = await authFetch(`/git/unstage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paths }),
  })
  return res.json()
}

export interface RemoteStatus {
  updateAvailable: boolean
  behind: number
  lastCheckedAt: number | null
  lastPulledAt: number | null
  error?: string
  branch: string
}

export async function fetchGitRemoteStatus(): Promise<RemoteStatus> {
  const res = await authFetch(`/git/remote-status`)
  return res.json()
}

export async function gitPull(): Promise<{
  ok: boolean
  output?: string
  error?: string
}> {
  const res = await authFetch(`/git/pull`, { method: 'POST' })
  return res.json()
}

export async function gitDiscardHunk(
  path: string,
  hunk: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await authFetch(`/git/discard-hunk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, hunk }),
  })
  return res.json()
}

export async function gitDiscard(path: string): Promise<{ ok: boolean }> {
  const res = await authFetch(`/git/discard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  })
  return res.json()
}

/** Push the working branch and open (or reuse) its pull request. */
export async function gitPush(
  title: string
): Promise<{
  ok: boolean
  pushed?: boolean
  created?: boolean
  pr?: GitPr
  error?: string
}> {
  const res = await authFetch(`/git/push`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  })
  return res.json()
}

/** Create a new working branch from the latest base. */
export async function gitCreateBranch(
  name: string
): Promise<{ ok: boolean; branch?: string; error?: string }> {
  const res = await authFetch(`/git/branch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  return res.json()
}

/** Merge the latest base into the current working branch. */
export async function gitUpdateBranch(): Promise<{
  ok: boolean
  updated?: boolean
  error?: string
}> {
  const res = await authFetch(`/git/branch/update`, { method: 'POST' })
  return res.json()
}

// Claude agent

export interface ClaudeStatus {
  authenticated: boolean
  error?: string
  account?: { email?: string; organization?: string }
}

export async function fetchClaudeStatus(
  force = false
): Promise<ClaudeStatus> {
  const url = force
    ? `/claude/status?force=true`
    : `/claude/status`
  const res = await authFetch(url)
  return res.json()
}

export interface LoginResult {
  manualUrl?: string
  automaticUrl?: string
  error?: string
}

export async function startClaudeLogin(): Promise<LoginResult> {
  const res = await authFetch(`/claude/login`, { method: 'POST' })
  return res.json()
}

export interface LoginCodeResult {
  account?: ClaudeStatus['account']
  error?: string
}

export async function submitClaudeLoginCode(
  code: string,
  state: string
): Promise<LoginCodeResult> {
  const res = await authFetch(`/claude/login/code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, state }),
  })
  return res.json()
}

export interface Conversation {
  id: string
  summary: string
  firstPrompt?: string
  lastModified: number
  customTitle?: string
}

export async function fetchConversations(
  limit = 20
): Promise<Conversation[]> {
  const res = await authFetch(`/claude/conversations?limit=${limit}`)
  return res.json()
}

export async function deleteConversation(id: string): Promise<void> {
  const res = await authFetch(
    `/claude/conversations/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  )
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error ?? 'Delete failed')
  }
}

export async function fetchConversationMessages(
  id: string
): Promise<any[]> {
  const res = await authFetch(`/claude/conversations/${id}/messages`)
  return res.json()
}

/** Upload a file for the agent. Returns the URL that identifies it. */
export async function uploadAttachment(file: File): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)
  const res = await authFetch(`/claude/attachments`, {
    method: 'POST',
    body: formData,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.url) throw new Error(data.error ?? 'Upload failed')
  return data.url
}

// Claude permissions

export interface PendingPermission {
  pending: true
  id: string
  toolName: string
  input: Record<string, unknown>
  title?: string
  decisionReason?: string
}

export async function respondToPermission(
  id: string,
  behavior: 'allow' | 'deny',
  options: {
    message?: string
    updatedInput?: Record<string, unknown>
  } = {}
): Promise<{ ok: boolean }> {
  const res = await authFetch(`/claude/permissions/${id}/respond`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ behavior, ...options }),
  })
  return res.json()
}

export interface PropSchema {
  name: string
  type:
    | 'string'
    | 'number'
    | 'boolean'
    | 'select'
    | 'json'
    | 'image'
    | 'date'
    | 'string-array'
    | 'object'
  optional?: boolean
  options?: string[]
  itemSchema?: PropSchema[]
}

export interface ComponentDescriptor {
  name: string
  props: PropSchema[]
  slots: string[]
}

export async function fetchComponents(): Promise<ComponentDescriptor[]> {
  const res = await authFetch(`/components`)
  return res.json()
}

export async function createFile(
  path: string,
  content = ''
): Promise<{ ok: boolean; path?: string; error?: string }> {
  const res = await authFetch(`/file/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, content }),
  })
  return res.json()
}

export async function renameFile(
  from: string,
  to: string,
  root: MediaRoot = 'content'
): Promise<{ ok: boolean; path?: string; error?: string }> {
  const res = await authFetch(`/file/rename`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, root }),
  })
  return res.json()
}

export async function duplicateFile(
  from: string,
  to: string
): Promise<{ ok: boolean; path?: string; error?: string }> {
  const res = await authFetch(`/file/duplicate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to }),
  })
  return res.json()
}

export async function deleteFile(
  path: string,
  root: MediaRoot = 'content'
): Promise<{ ok: boolean; error?: string }> {
  const res = await authFetch(`/file/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, root }),
  })
  return res.json()
}

export interface CollectionInfo {
  schema: FrontmatterFieldSchema[] | null
  loader?: 'glob' | 'file'
  pattern?: string | string[]
  base?: string
  filePath?: string
}

export async function fetchCollections(): Promise<{
  collections: Record<string, CollectionInfo>
  error?: string
}> {
  const res = await authFetch(`/collections`)
  return res.json()
}

export async function uploadMedia(
  file: File,
  targetDir: string,
  root: MediaRoot = 'content'
): Promise<{ ok: boolean; path: string; name: string; error?: string }> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('targetDir', targetDir)
  formData.append('root', root)
  const res = await authFetch(`/upload`, {
    method: 'POST',
    body: formData,
  })
  return res.json()
}
