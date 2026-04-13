import { useEffect, useRef } from 'react'
import { useFileStore } from '../store/fileStore'
import { getWebContainer } from '../services/webcontainer'

export function useFileSync() {
  const files = useFileStore((s) => s.files)
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  useEffect(() => {
    // For each file that exists, set up a debounced write to WebContainer FS
    Object.values(files).forEach((file) => {
      // Clear any existing timer for this file
      if(debounceTimers.current[file.path]) {
        clearTimeout(debounceTimers.current[file.path])
      }

      // Debounce 300ms — only write after user stops typing
      debounceTimers.current[file.path] = setTimeout(async () => {
        try {
          const wc = await getWebContainer()
          await wc.fs.writeFile(file.path, file.content)
        } catch (err) {
          // WebContainer not ready yet — this is fine on first render
        }
      }, 300)
    })
  }, [files])
}