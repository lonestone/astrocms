import React from 'react'
import { Link } from 'react-router'
import {
  TbExternalLink,
  TbGitCommit,
  TbMenu2,
  TbMessageChatbot,
  TbRocket,
  TbX,
} from 'react-icons/tb'
import Button from './Button.js'
import { HeaderAgentPrompt } from './HeaderAgentPrompt.js'
import { HeaderMenu } from './HeaderMenu.js'
import { IconButton } from './IconButton.js'
import { ThemeToggle } from './ThemeToggle.js'
import { useGitStatus } from '../../git/hooks/useGit.js'
import { usePublicConfig } from '../hooks/usePublicConfig.js'

interface Props {
  filesOpen: boolean
  onToggleFiles: () => void
  agentOpen: boolean
  onToggleAgent: () => void
  onNavigateGit: () => void
}

export function Header({
  filesOpen,
  onToggleFiles,
  agentOpen,
  onToggleAgent,
  onNavigateGit,
}: Props) {
  const config = usePublicConfig()
  const { data: files = [] } = useGitStatus()
  const changeCount = files.length

  return (
    <header className="relative z-20 flex h-13 shrink-0 items-center gap-1 border-b border-border bg-surface-raised px-2 md:gap-4 md:px-3">
      <IconButton
        label={filesOpen ? 'Close files' : 'Open files'}
        aria-expanded={filesOpen}
        active={filesOpen}
        onClick={onToggleFiles}
        className="lg:hidden"
      >
        {filesOpen ? <TbX size={18} /> : <TbMenu2 size={18} />}
      </IconButton>
      <Link
        to="/"
        className="flex shrink-0 items-center gap-2 rounded-md px-1.5 py-1 text-text no-underline transition-colors hover:bg-surface-hover"
        aria-label="AstroCMS home"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-fg">
          <TbRocket size={16} />
        </span>
        <span className="text-sm font-semibold tracking-tight max-md:hidden">AstroCMS</span>
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex justify-center max-md:hidden">
          <HeaderAgentPrompt />
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 md:gap-1.5">
        {changeCount > 0 && (
          <Button
            variant="success"
            onClick={onNavigateGit}
            icon={<TbGitCommit size={16} />}
            aria-label={`Review changes (${changeCount})`}
            className="max-lg:px-2 pointer-coarse:h-9"
          >
            <span className="max-lg:hidden">Review changes</span>
            <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/25 px-1 text-2xs font-semibold tabular-nums">
              {changeCount}
            </span>
          </Button>
        )}
        {config?.devServer && (
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Preview"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 max-lg:w-8 max-lg:px-0 pointer-coarse:h-9 pointer-coarse:max-lg:w-9 text-ui font-medium text-text-secondary no-underline transition-colors hover:bg-surface-hover hover:text-text"
          >
            <span className="max-lg:hidden">Preview</span>
            <TbExternalLink size={16} />
          </a>
        )}
        <Button
          active={agentOpen}
          variant="ghost"
          onClick={onToggleAgent}
          icon={<TbMessageChatbot size={16} />}
          aria-pressed={agentOpen}
          aria-label="Agent"
          className="max-lg:w-8 max-lg:px-0 pointer-coarse:h-9 pointer-coarse:max-lg:w-9"
        >
          <span className="max-lg:hidden">Agent</span>
        </Button>
        <div className="mx-1 h-5 w-px bg-border max-md:hidden" />
        <ThemeToggle />
        <HeaderMenu />
      </div>
    </header>
  )
}
