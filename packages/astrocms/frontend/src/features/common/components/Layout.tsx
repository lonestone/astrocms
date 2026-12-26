import React from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Sidebar } from '../../sidebar/components/Sidebar.js'
import { AgentPanel } from '../../agent/components/AgentPanel.js'
import { AgentRuntimeProvider } from '../../agent/contexts/AgentRuntimeContext.js'
import { FilePathProvider } from '../../editor/contexts/FilePathContext.js'
import { CurrentLangProvider } from '../contexts/CurrentLangContext.js'
import { Header } from './Header.js'
import { DrawerBackdrop } from './DrawerBackdrop.js'
import { AppRoutes } from './AppRoutes.js'
import { usePanelToggles } from '../hooks/usePanelToggles.js'
import { useCurrentFilePath } from '../hooks/useCurrentFilePath.js'
import { useGitRemoteSync } from '../../git/hooks/useGit.js'

export function Layout() {
  const navigate = useNavigate()
  const location = useLocation()
  const filePath = useCurrentFilePath()
  const panels = usePanelToggles(location.key)
  useGitRemoteSync()

  function handleSelectFile(path: string) {
    navigate(`/edit/${path}`)
  }

  const isGitRoute = location.pathname.startsWith('/git')
  const mainClass = isGitRoute
    ? '@container flex min-w-0 flex-1 flex-col overflow-hidden bg-bg lg:min-w-80'
    : '@container min-w-0 flex-1 overflow-auto bg-bg p-3 md:p-4 lg:min-w-80'

  return (
    <AgentRuntimeProvider onRequestOpen={panels.openAgent}>
      <CurrentLangProvider filePath={filePath}>
        <FilePathProvider filePath={filePath}>
          <Header
            filesOpen={panels.filesOpen}
            onToggleFiles={panels.toggleFiles}
            agentOpen={panels.agentOpen}
            onToggleAgent={panels.toggleAgent}
            onNavigateGit={() => navigate('/git')}
          />
          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            <Sidebar
              open={panels.filesOpen}
              onSelectFile={handleSelectFile}
            />
            <main className={mainClass}>
              <AppRoutes
                filePath={filePath}
                onSelectFile={handleSelectFile}
                onBrowseFiles={panels.toggleFiles}
              />
            </main>
            {panels.drawerOpen && (
              <DrawerBackdrop onClose={panels.closeDrawer} />
            )}
            <AgentPanel open={panels.agentOpen} />
          </div>
        </FilePathProvider>
      </CurrentLangProvider>
    </AgentRuntimeProvider>
  )
}
