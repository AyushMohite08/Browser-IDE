import { useEffect, useRef } from 'react'
import { getWebContainer } from '../services/webcontainer'
import { useTerminalStore } from '../store/terminalStore'
import { useFileStore } from '../store/fileStore'
import { getLanguageFromPath } from '../lib/fileUtils'
import { PROTECTED_FILES as VITE_CONFIG_FILES } from '../lib/fileUtils'

// Folders we never want to show in the sidebar
const IGNORED = new Set(['node_modules', '.git', 'dist', '.vite'])

async function readAllFiles(
  wc: Awaited<ReturnType<typeof getWebContainer>>,
  dir: string = '/'
): Promise<Record<string, string>> {

  const result: Record<string, string> = {}

  try {
    const entries = await wc.fs.readdir(dir, { withFileTypes: true })

    for(const entry of entries) {
      const name = entry.name
      if(IGNORED.has(name)) continue

      const fullPath = dir === '/' ? name : `${dir}/${name}`

      if(entry.isDirectory()) {
        const nested = await readAllFiles(wc, fullPath)
        Object.assign(result, nested)
      } else {
        try {
          const content = await wc.fs.readFile(fullPath, 'utf-8') as string
          result[fullPath] = content
        } catch {
          // Binary file or unreadable — skip
        }
      }
    }

  } catch {
    // Directory read failed — skip
  }

  return result

}

export function useFileWatcher() {
  const wcReady = useTerminalStore((s) => s.wcReady)
  const { files, updateFileContent, addFile } = useFileStore()
  const intervalRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined)

  useEffect(() => {
    if(!wcReady) return

    async function sync() {
      try {
        const wc = await getWebContainer()
        const wcFiles = await readAllFiles(wc)

        const currentFiles = useFileStore.getState().files

        // New files created via terminal — add to VFS
        Object.entries(wcFiles).forEach(([path, content]) => {
          if (!currentFiles[path]) {
            const language = getLanguageFromPath(path)
            addFile(path, language)
            // Set content after adding
            setTimeout(() => updateFileContent(path, content), 0)
          }
        })

        // Files modified via terminal — sync content to VFS
        // Only update if different AND not currently being edited
        // (Monaco is the source of truth for the active file)
        const activeFile = useFileStore.getState().activeFile
        Object.entries(wcFiles).forEach(([path, content]) => {
          if (path === activeFile) return // never overwrite what user is typing
          const existing = currentFiles[path]
          if (existing && existing.content !== content) {
            updateFileContent(path, content)
          }
        })

        // Files deleted via terminal — remove from VFS
        Object.keys(currentFiles).forEach((path) => {
          // Never remove config files from VFS even if not in WC
          if (VITE_CONFIG_FILES.has(path)) return
          if (!(path in wcFiles)) {
            useFileStore.getState().deleteFile(path)
          }
        })

      } catch {
        // WebContainer not ready yet
      }

    }

    // Poll every 2 seconds
    intervalRef.current = setInterval(sync, 2000)

    // Run immediately on mount
    sync()

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }

  }, [wcReady])
}