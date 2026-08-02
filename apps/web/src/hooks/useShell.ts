import { useEffect, useRef } from 'react'
import { getWebContainer } from '../services/webcontainer'
import { useTerminalStore } from '../store/terminalStore'
import { usePreviewStore } from '../store/previewStore'

export function useShell() {
  const terminal = useTerminalStore((s) => s.terminal)
  const wcReady = useTerminalStore((s) => s.wcReady)
  const { setUrl, setStatus } = usePreviewStore()
  const shellStarted = useRef(false)

  useEffect(() => {
    // Both conditions must be true before spawning
    if(!terminal || !wcReady || shellStarted.current) return
    shellStarted.current = true

    async function startShell() {
      try {
        const wc = await getWebContainer()

        const shell = await wc. spawn('/bin/jsh', {
          terminal: {
            cols: terminal!.cols,
            rows: terminal!.rows,
          },
        })
        
        // WebContainer shell output → xterm display
        shell.output.pipeTo(
          new WritableStream({
            write(data) {
              terminal!.write(data)
            },
          })
        )

        // xterm keystrokes → WebContainer shell input
        const writer = shell.input.getWriter()
        terminal!.onData((data) => {
          writer.write(data)
        })

        // Keep terminal cols/rows in sync when resized
        terminal!.onResize(({ cols, rows }) => {
          shell.resize({ cols, rows })
        })

        // Listen for server-ready from whichever process starts vite
        wc.on('server-ready', (_port, url) => {
          setUrl(url)
          setStatus('ready')
        })

        // Auto-start the dev server through the shell
        // Small delay to let the shell prompt appear first
        setTimeout(() => {
          writer.write('npm run dev\n')
        }, 300)

      } catch (err: any) {
        terminal?.write(`\r\nShell error: ${err.message}\r\n`)
      }
    }
      
    startShell()
      
  }, [terminal, wcReady])

}