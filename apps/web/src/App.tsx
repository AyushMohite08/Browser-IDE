import { useMonaco } from '@monaco-editor/react'
import { useState, useEffect } from 'react'
import { Editor } from './components/Editor/Editor'
import { FileTree } from './components/FileTree/FileTree'
import { Terminal } from './components/Terminal/Terminal'
import { Toolbar } from './components/Toolbar/Toolbar'
import { Preview } from './components/Preview/Preview'
import { SyncIndicator } from './components/SyncIndicator/SyncIndicator'
import { Toast } from './components/Toast/Toast'
import { FILE_ICON_COLOR, getFileIconLabel } from './lib/fileUtils'
import { useFileStore } from './store/fileStore'
import { useSyncStore } from './store/syncStore'
import { useDriveAuth } from './hooks/useDriveAuth'
import { useDriveSync } from './hooks/useDriveSync'
import { useFileSync } from './hooks/useFileSync'
import { useFilePersistence } from './hooks/useFilePersistence'
import { useFileWatcher } from './hooks/useFileWatcher'
import { useMonacoModels } from './hooks/useMonacoModels'
import { useShell } from './hooks/useShell'
import { useTypeDefinitions } from './hooks/useTypeDefinitions'
import { useWebContainer } from './hooks/useWebContainer'
import './index.css'

function App() {
  const monaco = useMonaco()
  const [errorCount, setErrorCount] = useState(0)

  const { files, activeFile, setActiveFile } = useFileStore()

  // Boot WebContainer once when app loads
  useFilePersistence() 
  useWebContainer()
  useFileSync()
  useMonacoModels()
  useTypeDefinitions()
  useShell()
  useFileWatcher()
  useDriveAuth()
  useDriveSync()

  useEffect(() => {
    if (!monaco) return
  
    const disposable = monaco.editor.onDidChangeMarkers(() => {
      const allMarkers = monaco.editor.getModelMarkers({})
      const errors = allMarkers.filter(
        (m) => m.severity === monaco.MarkerSeverity.Error
      )
      setErrorCount(errors.length)
    })
  
    return () => disposable.dispose()
  }, [monaco])

  return (
    <div className="flex flex-col h-screen w-screen bg-[#1e1e1e] overflow-hidden">

      {/* Title bar */}
      <div className="flex items-center justify-between h-9 px-4 bg-[#2d2d2d] border-b border-[#404040] flex-shrink-0 select-none">
        <span className="text-[#cccccc] text-xs font-medium">browser-ide</span>
        <span className="text-[#858585] text-xs">{activeFile}</span>
      </div>

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">

        {/* Sidebar */}
        <div className="flex flex-col w-48 bg-[#252526] border-r border-[#404040] flex-shrink-0 overflow-y-auto">
          <div className="px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-[#bbbbbb] select-none border-b border-[#404040] flex-shrink-0">
            Explorer
          </div>
          <Toolbar />
          <FileTree />
        </div>

        {/* Editor + Terminal column (left, 55% width) */}
        <div className="flex flex-col overflow-hidden min-h-0" style={{ flex: '0 0 55%' }}>

          {/* Tab bar */}
          <div className="flex items-center h-9 bg-[#252526] border-b border-[#404040] flex-shrink-0">
            <div className="flex items-center gap-2 px-4 h-full border-r border-[#404040] bg-[#1e1e1e] text-[#cccccc] text-xs select-none">
              <span className={FILE_ICON_COLOR[files[activeFile]?.language] ?? 'text-[#858585]'}>
                {getFileIconLabel(files[activeFile]?.language ?? '')}
              </span>
              <span>{activeFile.split('/').pop()}</span>
            </div>
          </div>
          
          {/* Editor — takes 65% of vertical space */}
          <div className="flex-1 overflow-hidden min-h-0">
            <Editor />
          </div>

          {/* Terminal — fixed 200px, never squashes editor */}
          <div className="flex-shrink-0 overflow-hidden" style={{ height: '200px' }}>
            <Terminal />
          </div>

        </div>

        {/* Preview column (right, 45% width) */}
        <div className="overflow-hidden" style={{ flex: '0 0 45%' }}>
          <Preview />
        </div>

      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between h-6 px-3 bg-[#007acc] flex-shrink-0 select-none">

        {/* Left — project name + language */}
        <div className="flex items-center gap-3">
          <span className="text-white text-[11px] font-medium">
            {useFileStore.getState().projectName}
          </span>
          <span className="text-white/60 text-[11px]">TypeScript</span>
        </div>

        {/* Right — sync indicator + error count + cursor */}
        <div className="flex items-center gap-4">
          <SyncIndicator />
          {errorCount > 0 && (
            <span className="text-white text-[11px]">
              ⓪ {errorCount} {errorCount === 1 ? 'error' : 'errors'}
            </span>
          )}
          <span className="text-white text-[11px]">Ln 1, Col 1</span>
        </div>
      </div>

      <Toast />
    </div>
  )
}

export default App