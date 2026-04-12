import { useEffect, useRef } from 'react'
import { getWebContainer } from '../services/webcontainer'
import { useTerminalStore } from '../store/terminalStore'

export function useWebContainer() {
  const addLine = useTerminalStore((s) => s.addLine)
  const booted = useRef(false)

  useEffect(() => {
    if(booted.current) return
    booted.current = true
    
    addLine('Booting WebContainer...')

    getWebContainer()
      .then((wc) => {
        addLine('WebContainer ready.')
        addLine(`Node version: checking...`)

        // Spawn a quick node --version to confirm Node.js is alive
        wc.spawn('node', ['--version']).then((process) => {
          process.output.pipeTo(
            new WritableStream({
              write(chunk) {
                addLine(`node ${chunk.trim()}`)
              },
            })
          )
        })
      })
      .catch((err) => {
        addLine(`ERROR: ${err.message}`)
      })
  }, [])

}