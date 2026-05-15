import { useEffect, useRef } from 'react'
import { get, set, del } from 'idb-keyval'
import { useFileStore, INITIAL_FILES } from '../store/fileStore'
import { useSyncStore } from '../store/syncStore'

const FILES_KEY = 'browser-ide-files-v2'
const META_KEY = 'browser-ide-meta-v2'

// Exported so Toolbar can call it on reset
export async function clearPersistedFiles() {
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
  // Mark dirty immediately when files change
  useEffect(() => {

    if(!hydrated) return 

    // Never overwrite offline status
    const currentStatus = useSyncStore.getState().status
    if (currentStatus !== 'drive-error') {
      useSyncStore.getState().setStatus('dirty')
    }

    if (saveTimer.current) clearTimeout(saveTimer.current)

    saveTimer.current = setTimeout(async () => {
      try {
        const state = useFileStore.getState()
        const { setStatus, setLastSaved, driveConnected } = useSyncStore.getState()
        
        setStatus('saving')

        await set(FILES_KEY, state.files)
        await set(META_KEY, {
          projectId: state.projectId,
          projectName: state.projectName,
        })

        // If Drive connected, status becomes 'syncing' (handled by Drive hook later)
        // For now just mark as locally saved
        setLastSaved(new Date())
        setStatus(driveConnected ? 'syncing' : 'saved')

      } catch (err) {
        console.warn('Could not save to IndexedDB:', err)
        useSyncStore.getState().setStatus('idle')
      }
    }, 2000)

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

    }

    window.addEventListener('beforeunload', handleUnload)

    return () => window.removeEventListener('beforeunload', handleUnload)
    
  }, [files, hydrated])
  
}