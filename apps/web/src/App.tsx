import { Editor } from './components/Editor/Editor'
import './index.css'

function App() {
  return (
    <div className="flex flex-col h-screen w-screen bg-[#1e1e1e] overflow-hidden">

      {/* ---- Title bar ----- */}
      <div className="flex items-center justify-between h-9 px-4 bg-[#2d2d2d] border-b border-[#404040] flex-shrink-0 select-none">
        <span className="text-[#cccccc] text-xs font-medium">browser-ide</span>
        <span className="text-[#858585] text-xs">App.tsx</span>
      </div>

      {/* ---- Main area (sidebar + editor) ----- */}
      <div className="flex flex-1 overflow-hidden">

        {/* ---- Left sidebar ----- */}
        <div className="flex flex-col w-48 bg-[#252526] border-r border-[#404040] flex-shrink-0">

          {/* Sidebar header */}
          <div className="px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-[#bbbbb] select-none border-b border-[#404040]">
            Explorer
          </div>

          {/* File list placeholder */}
          <div className="flex flex-col px-2 py-1 gap-0.5">
            <div className="flex items-center gap-2 px-2 py-1 rounded text-[#cccccc] text-xs bg-[#37373d] cursor-pointer select-none">
              <span className="text-[10px] text-[#858585]">TSX</span>
              <span>App.tsx</span>
            </div>
            <div className="flex items-center gap-2 px-2 py-1 rounded text-[#858585] text-xs hover:bg-[#2a2d2e] cursor-pointer select-none">
              <span className="text-[10px]">TSX</span>
              <span>main.tsx</span>
            </div>
          </div>
        </div>

        {/* ---- Editor area ----- */}
        <div className="flex flex-col flex-1 overflow-hidden">

          {/* Tab bar */}
          <div className="flex items-center h-9 bg-[#252526] border-b border-[#404040] flex-shrink-0">
            <div className="flex items-center gap-2 px-4 h-full border-r border-[#404040] bg-[#1e1e1e] text-[#cccccc] text-xs select-none cursor-default">
              <span className="text-[#4ec9b0]">TSX</span>
              <span>App.tsx</span>
            </div>
          </div>

          {/* Monaco editor */}
          <div className="flex-1 overflow-hidden">
            <Editor />
          </div>
        </div>

      </div>

      {/* ---- Status bar ----- */}
      <div className="flex items-center justify-between h-6 px-3 bg-[#007acc] flex-shrink-0 select-none">
        <span className="text-white text-[11px]">TypeScript</span>
        <span className="text-white text-[11px]">Ln 1, Col 1</span>
      </div>

    </div>
  )
}

export default App