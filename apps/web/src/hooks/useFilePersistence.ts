import { useEffect, useRef } from 'react'
import { get, set, del } from 'idb-keyval'
import { useFileStore, INITIAL_FILES } from '../store/fileStore'

// const IDB_KEY = 'browser-ide-files'
const FILES_KEY = 'browser-ide-files-v2'
const META_KEY = 'browser-ide-meta-v2'

// Exported so Toolbar can call it on reset
export async function clearPersistedFiles() {
  // await del(IDB_KEY)
  await del(FILES_KEY)
  await del(META_KEY)
}

// Module-level cancel ref — accessible outside the hook
let cancelPendingSave: (() => void) | null = null

export function cancelPendingPersistence() {
  if (cancelPendingSave) cancelPendingSave()
}


export function useFilePersistence() {
  const { setFiles, setHydrated, files, hydrated } = useFileStore()
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // Register the cancel function at module level
  cancelPendingSave = () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current)
      saveTimer.current = undefined
    }
  }

  // On mount - load from IndexedDB
  useEffect(() => {

    async function load() {
      try {
        // const saved = await get<{
        //   files: typeof files
        //   projectId: string
        //   projectName: string
        // }>(IDB_KEY)

        const savedFiles = await get<typeof files>(FILES_KEY)
        const savedMeta = await get<{ projectId: string, projectName: string }>(META_KEY)

        if(savedFiles && Object.keys(savedFiles).length > 0) {
          setFiles(savedFiles)
        }
        if(savedMeta?.projectId) {
          useFileStore.setState({ projectId: savedMeta.projectId })
        }
        if(savedMeta?.projectName) {
          useFileStore.setState({ projectName: savedMeta.projectName })
        }

        // if(saved && Object.keys(saved.files ?? {}).length > 0) {
        //   setFiles(saved.files)
        //   if(saved.projectId) useFileStore.setState({ projectId: saved.projectId })
        //   if(saved.projectName) useFileStore.setState({ projectName: saved.projectName })
        // }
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
        // await set(IDB_KEY, {
        //   files,
        //   projectId: useFileStore.getState().projectId,
        //   projectName: useFileStore.getState().projectName,
        // })

        const state = useFileStore.getState()
        await set(FILES_KEY, state.files)
        await set(META_KEY, {
          projectId: state.projectId,
          projectName: state.projectName,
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
      const state = useFileStore.getState()
      // Fire and forget — browser gives ~500ms
      set(FILES_KEY, state.files)
      set(META_KEY, {
        projectId: state.projectId,
        projectName: state.projectName,
      })

      // import('idb-keyval').then(({ set }) => set(IDB_KEY, files))
    }

    window.addEventListener('beforeunload', handleUnload)

    return () => window.removeEventListener('beforeunload', handleUnload)
    
  }, [files, hydrated])
  
}