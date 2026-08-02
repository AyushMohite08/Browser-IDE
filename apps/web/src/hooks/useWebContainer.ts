import { useEffect, useRef } from 'react'
import { getWebContainer } from '../services/webcontainer'
import { useTerminalStore } from '../store/terminalStore'
import { usePreviewStore } from '../store/previewStore'
import { useFileStore } from '../store/fileStore'

export function useWebContainer() {
  const write = useTerminalStore((s) => s.write)
  const { setStatus } = usePreviewStore()
  const files = useFileStore((s) => s.files)
  const hydrated = useFileStore((s) => s.hydrated)
  const booted = useRef(false)

  useEffect(() => {
    // Wait until IndexedDB has finished loading before booting
    if (!hydrated) return
    if(booted.current) return
    booted.current = true

    async function start() {
      try {
        write('Booting WebContainer...\r\n')
        const wc = await getWebContainer()
        write('WebContainer ready.\r\n')

        // 1. Mount all files from the VFS into WebContainer
        write('Mounting files...\r\n')
        const mountStructure: Record<string, any> = {}
        Object.values(files).forEach((f) => {
          const parts = f.path.split('/')
          let current = mountStructure

          // Create nested folder structure
          parts.forEach((part, index) => {
            if (index === parts.length - 1) {
              // Last part — this is the file
              current[part] = { file: { contents: f.content } }
            } else {
              // Middle part — this is a directory
              if (!current[part]) {
                current[part] = { directory: {} }
              }
              current = current[part].directory
            }
          })
        })
        await wc.mount(mountStructure)
        write('Files mounted.\r\n')

        // 2. Run npm install
        setStatus('installing')
        write('Running npm install...\r\n')
        const install = await wc.spawn('npm', ['install'])
        install.output.pipeTo(
          new WritableStream({
            write(chunk) { 
              write(chunk) 
            },
          })
        )
        const installCode = await install.exit
        if (installCode !== 0) {
          write(`\r\nnpm install failed (exit ${installCode})\r\n`)
          setStatus('error')
          return
        }
        write('\r\nnpm install complete.\r\n')

        // Signal that WebContainer is ready for the shell to take over
        // 3. Run npm run dev
        useTerminalStore.getState().setWcReady(true)
        setStatus('starting')
        write('\r\nShell ready — run "npm run dev" to start the server.\r\n\r\n')

      } catch (err) {
        write(`\r\nERROR: ${(err as Error).message}\r\n`)
        setStatus('error')
      }
    }

    start()
    
  }, [hydrated])

}