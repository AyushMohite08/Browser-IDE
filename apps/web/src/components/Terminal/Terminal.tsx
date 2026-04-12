import { useTerminalStore } from '../../store/terminalStore'

export function Terminal() {
  const lines = useTerminalStore((s) => s.lines)

  return (
    <div className="h-full bg-[#1e1e1e] border-t border-[#404040] flex flex-col">
      <div className="flex items-center h-7 px-3 bg-[#252526] border-b border-[#404040] flex-shrink-0">
        <span className="text-[#cccccc] text-[11px] font-medium uppercase tracking-widest">Terminal</span>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-2 font-mono text-[12px] text-[#cccccc] leading-5">
        {lines.length === 0 && (
          <span className="text-[#858585]">Waiting for WebContainer...</span>
        )}
        {lines.map((line, i) => (
          <div key={i} className="whitespace-pre-wrap break-all">{line}</div>
        ))}
      </div>
    </div>
  )
}