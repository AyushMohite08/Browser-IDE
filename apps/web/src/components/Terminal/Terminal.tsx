import { useEffect, useRef } from 'react'
import { Terminal as XTerm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { useTerminalStore } from '../../store/terminalStore'
import { WebLinksAddon } from '@xterm/addon-web-links'

export function Terminal() {

  const containerRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTerm | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const setTerminal = useTerminalStore((s) => s.setTerminal)

  useEffect(() => {
    if(!containerRef.current || xtermRef.current) return

    const term = new XTerm({
      theme: {
        background: '#1e1e1e',
        foreground: '#cccccc',
        cursor: '#cccccc',
        selectionBackground: '#264f78',
        black: '#1e1e1e',
        red: '#f48771',
        green: '#4ec9b0',
        yellow: '#dcdcaa',
        blue: '#569cd6',
        magenta: '#c586c0',
        cyan: '#4ec9b0',
        white: '#d4d4d4',
      },
      fontFamily: '"Cascadia Code", "Fira Code", "Courier New", monospace',
      fontSize: 13,
      lineHeight: 1.4,
      cursorBlink: true,
      allowTransparency: true,
      scrollback: 1000,
    })

    const fitAddon = new FitAddon()
    const webLinksAddon = new WebLinksAddon()

    term.loadAddon(fitAddon)
    term.loadAddon(webLinksAddon)

    term.open(containerRef.current)
    fitAddon.fit()

    xtermRef.current = term
    fitAddonRef.current = fitAddon

    // Register in store so useWebContainer can write to it
    setTerminal(term)

    // Resize observer — refit when container size changes
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(() => {
        try { fitAddonRef.current?.fit() } catch {}
      })
    })
    // const observer = new ResizeObserver(() => {
    //   try { fitAddon.fit() } catch {}
    // })
    // observer.observe(containerRef.current)

    return () => {
      observer.disconnect()
      term.dispose()
      xtermRef.current = null
    }
  }, [])

  return (
    <div className="h-full flex flex-col bg-[#1e1e1e] border-t border-[#404040]">
      <div className="flex items-center h-7 px-3 bg-[#252526] border-b border-[#404040] flex-shrink-0">
        <span className="text-[#cccccc] text-[11px] font-medium uppercase tracking-widest">
          Terminal
        </span>
      </div>
      <div ref={containerRef} className="flex-1 overflow-hidden px-1 py-1" />
    </div>
  )
}