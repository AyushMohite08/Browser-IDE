import { useMonaco } from '@monaco-editor/react'
import { useState, useEffect } from 'react'
import { Editor } from './components/Editor/Editor'
import { Terminal } from './components/Terminal/Terminal'
import { Toolbar } from './components/Toolbar/Toolbar'
import { Preview } from './components/Preview/Preview'
import { useFileStore } from './store/fileStore'
import { useFileSync } from './hooks/useFileSync'
import { useFilePersistence } from './hooks/useFilePersistence'
import { useMonacoModels } from './hooks/useMonacoModels'
import { useTypeDefinitions } from './hooks/useTypeDefinitions'
import { useWebContainer } from './hooks/useWebContainer'
import './index.css'

const FILE_ICON_COLOR: Record<string, string> = {
  typescript: 'text-[#4ec9b0]',
  css: 'text-[#42a5f5]',
  json: 'text-[#ffd700]',
  html: 'text-[#e06c75]',
}

function App() {
  const monaco = useMonaco()
  const [errorCount, setErrorCount] = useState(0)

  const { files, activeFile, setActiveFile } = useFileStore()
  const fileList = Object.values(files)

  // Boot WebContainer once when app loads
  useFilePersistence() 
  useWebContainer()
  useFileSync()
  useMonacoModels()
  useTypeDefinitions()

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
        <div className="flex flex-col w-48 bg-[#252526] border-r border-[#404040] flex-shrink-0">
          <div className="px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-[#bbbbbb] select-none border-b border-[#404040]">
            Explorer
          </div>

          <Toolbar />

          <div className="flex flex-col px-2 py-1 gap-0.5">
            {fileList.map((file) => (
              <div
                key={file.path}
                onClick={() => setActiveFile(file.path)}
                className={`flex items-center gap-2 px-2 py-1 rounded text-xs cursor-pointer select-none transition-colors ${
                  activeFile === file.path
                    ? 'bg-[#37373d] text-[#cccccc]'
                    : 'text-[#858585] hover:bg-[#2a2d2e] hover:text-[#cccccc]'
                }`}
              >
                <span className={`text-[10px] font-medium ${FILE_ICON_COLOR[file.language] ?? 'text-[#858585]'}`}>
                  {file.language === 'typescript' ? 'TSX'
                    : file.language === 'html' ? 'HTML'
                    : file.language.toUpperCase().slice(0, 4)}
                </span>
                <span>{file.path}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Editor + Terminal column (left, 55% width) */}
        <div className="flex flex-col overflow-hidden min-h-0" style={{ flex: '0 0 55%' }}>
          <div className="flex items-center h-9 bg-[#252526] border-b border-[#404040] flex-shrink-0">
            <div className="flex items-center gap-2 px-4 h-full border-r border-[#404040] bg-[#1e1e1e] text-[#cccccc] text-xs select-none">
              <span className={FILE_ICON_COLOR[files[activeFile]?.language] ?? 'text-[#858585]'}>
                {files[activeFile]?.language === 'typescript' ? 'TSX'
                  : files[activeFile]?.language?.toUpperCase().slice(0, 4)}
              </span>
              <span>{activeFile}</span>
            </div>
          </div>
          {/* Editor — takes 65% of vertical space */}
          <div className="relative" style={{ flex: '0 0 65%' }}>
            <Editor />
          </div>
          <div className="overflow-hidden" style={{ flex: '0 0 35%' }}>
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
        <span className="text-white text-[11px]">TypeScript</span>
        <div className="flex items-center gap-3">
          {errorCount > 0 && (
            <span className="text-white text-[11px]">
              ⓪ {errorCount} {errorCount === 1 ? 'error' : 'errors'}
            </span>
          )}
          <span className="text-white text-[11px]">Ln 1, Col 1</span>
        </div>
      </div>

    </div>
  )
}

export default App