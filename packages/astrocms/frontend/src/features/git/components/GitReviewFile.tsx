import React, { useState } from 'react'
import { TbTrash } from 'react-icons/tb'
import { GitFileDiff } from './GitFileDiff.js'
import { useGitDiscard } from '../hooks/useGit.js'
import Button from '../../common/components/Button.js'
import type { GitFile } from '../../../api.js'

interface Props {
  file: GitFile
  diff: string
}

const STATUS_LABEL: Record<string, string> = {
  M: 'Modified',
  A: 'Added',
  D: 'Deleted',
  R: 'Renamed',
  '?': 'New',
  U: 'Conflict',
}

function statusStyle(status: string) {
  if (status === 'D') return 'bg-danger-soft text-danger-text'
  if (status === 'A' || status === '?') return 'bg-success-soft text-success-text'
  if (status === 'U') return 'bg-warning-soft text-warning-text'
  return 'bg-accent-soft text-accent-text'
}

export function GitReviewFile({ file, diff }: Props) {
  const discard = useGitDiscard()
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  function handleDiscard() {
    if (confirmDiscard) {
      discard.mutate(file.path)
      setConfirmDiscard(false)
    } else {
      setConfirmDiscard(true)
    }
  }

  const dir = file.path.includes('/')
    ? file.path.slice(0, file.path.lastIndexOf('/') + 1)
    : ''
  const base = file.path.slice(dir.length)

  return (
    <section
      id={`file-${file.path}`}
      className="overflow-hidden rounded-panel border border-border bg-surface-raised"
    >
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-surface px-3 md:px-4 py-2.5">
        <span
          className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${statusStyle(
            file.status
          )}`}
        >
          {STATUS_LABEL[file.status] || file.status}
        </span>
        <span
          className="flex min-w-0 flex-1 font-mono text-ui"
          title={file.path}
        >
          <span className="min-w-0 truncate text-text-muted">{dir}</span>
          <span className="max-w-[75%] shrink-0 truncate text-text">{base}</span>
        </span>
        {confirmDiscard ? (
          <div className="flex gap-1 @max-[560px]:w-full @max-[560px]:justify-end">
            <Button size="sm" variant="danger" onClick={handleDiscard}>
              Discard changes
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setConfirmDiscard(false)}
            >
              Keep
            </Button>
          </div>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            onClick={handleDiscard}
            icon={<TbTrash size={14} />}
            aria-label={`Discard all changes for ${file.path}`}
            className="hover:text-danger-text!"
          >
            <span className="@max-[560px]:hidden">Discard</span>
          </Button>
        )}
      </header>
      <GitFileDiff path={file.path} diff={diff} />
    </section>
  )
}
