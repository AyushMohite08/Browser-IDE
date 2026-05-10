import { useEffect, useRef } from 'react'
import { useFileStore } from '../store/fileStore'
import { getWebContainer } from '../services/webcontainer'

// These files cause Vite to fully restart if touched — never sync on keystroke
const VITE_CONFIG_FILES = new Set([
  'vite.config.ts',
  'vite.config.js',
  'package.json',
  // 'index.html',
])

export function useFileSync() {
  const files = useFileStore((s) => s.files)
  const prevFilesRef = useRef<typeof files>({})
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  useEffect(() => {
    const prevFiles = prevFilesRef.current

    Object.values(files).forEach((file) => {
      // Skip config files — they restart the Vite server when written
      if (VITE_CONFIG_FILES.has(file.path)) return

      // Skip if content hasn't actually changed
      const prev = prevFiles[file.path]
      if (prev && prev.content === file.content) return

      // Clear existing timer for this specific file
      if (debounceTimers.current[file.path]) {
        clearTimeout(debounceTimers.current[file.path])
      }

      // Debounce 300ms — only write after user stops typing
      debounceTimers.current[file.path] = setTimeout(async () => {
        try {
          const wc = await getWebContainer()

          // Create parent directories if path is nested
          const parts = file.path.split('/')
          if (parts.length > 1) {
            const dir = parts.slice(0, -1).join('/')
            await wc.fs.mkdir(dir, { recursive: true })
          }

          await wc.fs.writeFile(file.path, file.content)
        } catch (err) {
          // WebContainer not ready yet — safe to ignore
          console.warn('FileSync write failed:', file.path, err)
        }
      }, 300)
    })

    // Update previous snapshot
    prevFilesRef.current = files
    
  }, [files])
}