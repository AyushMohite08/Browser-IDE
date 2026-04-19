import { useEffect, useRef } from 'react'
import { getWebContainer } from '../services/webcontainer'
import { useTerminalStore } from '../store/terminalStore'
import { usePreviewStore } from '../store/previewStore'
import { useFileStore } from '../store/fileStore'

export function useWebContainer() {
  const addLine = useTerminalStore((s) => s.addLine)
  const { setUrl, setStatus } = usePreviewStore()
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
        addLine('Booting WebContainer...')
        const wc = await getWebContainer()
        addLine('WebContainer ready.')

        // 1. Mount all files from the VFS into WebContainer
        addLine('Mounting files...')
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
        addLine('Files mounted.')

        // 2. Run npm install
        setStatus('installing')
        addLine('Running npm install...')
        const install = await wc.spawn('npm', ['install'])
        install.output.pipeTo(
          new WritableStream({
            write(chunk) { addLine(chunk) },
          })
        )
        const installCode = await install.exit
        if (installCode !== 0) {
          addLine(`npm install failed with code ${installCode}`)
          setStatus('error')
          return
        }
        addLine('npm install complete.')

        // 3. Run npm run dev
        setStatus('starting')
        addLine('Starting dev server...')
        const dev = await wc.spawn('npm', ['run', 'dev'])
        dev.output.pipeTo(
          new WritableStream({
            write(chunk) { addLine(chunk) },
          })
        )

        // 4. Wait for server-ready event — WebContainer fires this when Vite is up
        wc.on('server-ready', (port, url) => {
          addLine(`Server ready on port ${port}`)
          setUrl(url)
          setStatus('ready')
        })

      } catch (err) {
        addLine(`ERROR: ${err.message}`)
        setStatus('error')
      }
    }

    start()
    
  }, [hydrated])

}