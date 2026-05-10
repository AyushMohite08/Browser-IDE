import { useEffect, useRef } from 'react'
import { get, set, del } from 'idb-keyval'
import { useFileStore, INITIAL_FILES } from '../store/fileStore'

const IDB_KEY = 'browser-ide-files'

export async function clearPersistedFiles() {
  await del(IDB_KEY)
}

export function useFilePersistence() {
  const { setFiles, setHydrated, files, hydrated } = useFileStore()
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // On mount - load from IndexedDB
  useEffect(() => {

    async function load() {
      try {
        const saved = await get<{
          files: typeof files
          projectId: string
          projectName: string
        }>(IDB_KEY)

        if(saved && Object.keys(saved.files ?? {}).length > 0) {
          setFiles(saved.files)
          if(saved.projectId) useFileStore.setState({ projectId: saved.projectId })
          if(saved.projectName) useFileStore.setState({ projectName: saved.projectName })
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
        await set(IDB_KEY, {
          files,
          projectId: useFileStore.getState().projectId,
          projectName: useFileStore.getState().projectName,
        })
      } catch (err) {
        console.warn('Could not save to IndexedDB:', err)
      }
    }, 1000)

  }, [files, hydrated])

  // Emergency save on tab close — bypasses the debounce
  useEffect(() => {
    function handleUnload() {
      if (!hydrated) return
      // idb-keyval's set is async but we fire it anyway —
      // modern browsers give ~500ms for async work in beforeunload
      import('idb-keyval').then(({ set }) => set(IDB_KEY, files))
    }
    window.addEventListener('beforeunload', handleUnload)
    return () => window.removeEventListener('beforeunload', handleUnload)
  }, [files, hydrated])
  
}