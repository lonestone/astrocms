import React from 'react'
import { TbFileText, TbFolderOpen } from 'react-icons/tb'
import Button from './Button.js'

interface Props {
  /** Opens the file drawer, on screens where the sidebar is hidden. */
  onBrowseFiles: () => void
}

export function Placeholder({ onBrowseFiles }: Props) {
  return (
    <div className="flex h-full items-center justify-center p-4 md:p-10">
      <div className="flex max-w-xs flex-col items-center text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-panel border border-border bg-surface-raised text-text-muted">
          <TbFileText size={22} />
        </div>
        <h2 className="text-base font-semibold text-text">No file open</h2>
        <p className="mt-1 text-ui text-text-muted">
          Pick a page in your files, or ask the agent to create one.
        </p>
        <Button
          variant="primary"
          size="lg"
          icon={<TbFolderOpen size={16} />}
          onClick={onBrowseFiles}
          className="mt-4 lg:hidden"
        >
          Browse files
        </Button>
      </div>
    </div>
  )
}
