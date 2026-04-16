import { useEffect, useRef } from 'react'
import { get, set } from 'idb-keyval'
import { useFileStore, INITIAL_FILES } from '../store/fileStore'

const IDB_KEY = 'browser-ide-files'

export function useFilePersistence() {
  const { setFiles, setHydrated, files, hydrated } = useFileStore()
  const saveTimer = useRef<ReturnType<typeof setTimeout>>()

  // On mount - load from IndexedDB
  useEffect(() => {

    async function load() {
      try {
        const saved = await get<typeof files>(IDB_KEY)
        if(saved && Object.keys(saved).length > 0) {
          setFiles(saved)
        }
      } catch (err) {
        // IndexedDB unavailable — fall back to initial files silently
        console.warn('Could not load from IndexedDB:', err)
      } finally {
        // Always mark hydrated so the app proceeds
        setHydrated(true)
      }
    }

    load()

  }, [])

  // On every file change — save to IndexedDB (debounced 1s)
  useEffect(() => {

    if(!hydrated) return 

    if (saveTimer.current) clearTimeout(saveTimer.current)

    saveTimer.current = setTimeout(async () => {
      try {
        await set(IDB_KEY, files)
      } catch (err) {
        console.warn('Could not save to IndexedDB:', err)
      }
    }, 1000)

  }, [files, hydrated])
}