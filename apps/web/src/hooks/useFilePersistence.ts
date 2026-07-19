import { useEffect, useRef } from 'react'
import { useFileStore, INITIAL_FILES } from '../store/fileStore'
import type { FileEntry } from '../store/fileStore'
import { useSyncStore } from '../store/syncStore'
import { getLanguageFromPath } from '../lib/fileUtils'
import {
  getProjectDir,
  readAllOpfsFiles,
  readOpfsMeta,
  writeOpfsFile,
  writeAllOpfsFiles,
  writeOpfsMeta,
  deleteOpfsFile,
  clearProjectDir,
} from '../lib/opfs'

// ─── Reset helper — exported for Toolbar ─────────────────────────────────────
// del() is correct here — we want to fully remove the project directory on reset.
export async function clearPersistedFiles(): Promise<void> {
  const { projectId } = useFileStore.getState()
  await clearProjectDir(projectId)
  // Immediately seed the fresh directory with INITIAL_FILES so OPFS is never
  // partially empty. Without this, only edited files reach OPFS before the
  // next potential tab close, causing missing files on the subsequent load.
  const projectDir = await getProjectDir(projectId)
  await writeAllOpfsFiles(projectDir, INITIAL_FILES)
  await writeOpfsMeta(projectDir, { projectId, projectName: 'My Project' })
}

// ─── Module-level timer ID ────────────────────────────────────────────────────
// Storing the timer ID at module scope (rather than a closure over a hook ref)
// means cancelPendingPersistence() can call clearTimeout() directly without
// capturing any hook-instance state. Safe across Strict Mode double-invokes.
let pendingSaveTimer: ReturnType<typeof setTimeout> | undefined = undefined

export function cancelPendingPersistence(): void {
  if (pendingSaveTimer) {
    clearTimeout(pendingSaveTimer)
    pendingSaveTimer = undefined
  }
}

export function useFilePersistence() {
  const { setFiles, setHydrated, files, hydrated } = useFileStore()
  const justLoadedRef = useRef(true)
  // Tracks the files state at the time of the last OPFS write.
  // Used to diff against current state so only changed/deleted files are written.
  const prevFilesRef = useRef<Record<string, FileEntry>>({})

  // ─── On mount: load from OPFS (or emergency fallback on tab-close) ─────────
  useEffect(() => {
    async function load() {
      try {
        // sessionStorage survives page refreshes within the same tab but is
        // cleared when the tab is fully closed. We use this to distinguish:
        //   • Refresh  → wasBeforeunload = true  → OPFS already correct, skip write
        //   • Tab close + reopen → wasBeforeunload = false → restore from localStorage
        const wasBeforeunload = sessionStorage.getItem('was_beforeunload') === 'true'
        sessionStorage.removeItem('was_beforeunload')

        const emergencyFilesRaw = localStorage.getItem('emergency-files-backup')
        const emergencyMetaRaw  = localStorage.getItem('emergency-meta-backup')

        // projectId is already stable (set from localStorage in fileStore init)
        const { projectId } = useFileStore.getState()
        const projectDir = await getProjectDir(projectId)

        if (wasBeforeunload) {
          // ── Refresh path ──────────────────────────────────────────────────
          // OPFS already has the correct state (written by the last completed
          // debounced save). Clear the stale localStorage backup and fall through
          // to the normal OPFS load below.
          localStorage.removeItem('emergency-files-backup')
          localStorage.removeItem('emergency-meta-backup')
        } else if (emergencyFilesRaw && emergencyMetaRaw) {
          // ── Tab-close + reopen path ───────────────────────────────────────
          // sessionStorage was wiped when the tab closed. The localStorage backup
          // may contain edits the 5-second debounce had not yet flushed to OPFS.
          const loadedFiles: Record<string, FileEntry> = JSON.parse(emergencyFilesRaw)
          const loadedMeta = JSON.parse(emergencyMetaRaw)

          // Use the projectId captured in the backup, not the localStorage pointer.
          // In the single-project case they always match. When project switching
          // is added, this ensures the restore writes to the correct OPFS directory.
          const targetProjectId = loadedMeta.projectId ?? projectId
          const targetProjectDir = targetProjectId !== projectId
            ? await getProjectDir(targetProjectId)
            : projectDir
          await writeAllOpfsFiles(targetProjectDir, loadedFiles)
          await writeOpfsMeta(targetProjectDir, loadedMeta)

          // Keep localStorage in sync so the next boot reads the restored project
          if (loadedMeta.projectId && loadedMeta.projectId !== projectId) {
            localStorage.setItem('browser-ide-project-id', loadedMeta.projectId)
            useFileStore.setState({ projectId: loadedMeta.projectId })
          }

          localStorage.removeItem('emergency-files-backup')
          localStorage.removeItem('emergency-meta-backup')

          setFiles(loadedFiles)
          if (loadedMeta?.projectName) {
            useFileStore.setState({ projectName: loadedMeta.projectName })
          }

          // Seed the diff ref so the next debounced save writes only changed files
          prevFilesRef.current = loadedFiles
          return // hydration handled in finally block
        }

        // ── Normal OPFS load (first-ever open, or refresh fall-through) ─────
        const meta     = await readOpfsMeta(projectDir)
        const rawFiles = await readAllOpfsFiles(projectDir)

        if (Object.keys(rawFiles).length > 0) {
          // Reconstruct FileEntry objects — language is derived from extension,
          // not stored in OPFS, since it is deterministic from the file path.
          const fileEntries: Record<string, FileEntry> = {}
          for (const [path, content] of Object.entries(rawFiles)) {
            fileEntries[path] = { path, content, language: getLanguageFromPath(path) }
          }
          setFiles(fileEntries)
          // Seed the diff ref — the first debounced save after this will write
          // only the one file that was actually edited, not everything.
          prevFilesRef.current = fileEntries
        }
        // If rawFiles is empty → first-ever open → INITIAL_FILES stay as-is.
        // prevFilesRef stays {} → first save writes all INITIAL_FILES once (correct).

        if (meta?.projectName) {
          useFileStore.setState({ projectName: meta.projectName })
        }
      } catch (err) {
        console.warn('Could not load from OPFS or localStorage:', err)
      } finally {
        setHydrated(true)
        // Small delay before allowing saves to prevent the boot-render from
        // immediately triggering a redundant debounced save.
        setTimeout(() => {
          justLoadedRef.current = false
        }, 500)
      }
    }
    load()
  }, [])


  // ─── On every file change: debounced per-file save to OPFS (5 seconds) ──────
  useEffect(() => {
    if (!hydrated) return
    if (justLoadedRef.current) return

    // Never overwrite a drive-error status with 'dirty'
    const currentStatus = useSyncStore.getState().status
    if (currentStatus !== 'drive-error') {
      useSyncStore.getState().setStatus('dirty')
    }

    if (pendingSaveTimer) clearTimeout(pendingSaveTimer)

    pendingSaveTimer = setTimeout(async () => {
      pendingSaveTimer = undefined
      try {
        const state = useFileStore.getState()
        const { setStatus, setLastSaved, driveConnected } = useSyncStore.getState()

        setStatus('saving')

        const projectDir = await getProjectDir(state.projectId)
        const currFiles = state.files
        const prev = prevFilesRef.current

        // Write only files that are new or have changed content.
        // For a single-editor setup this is almost always exactly one file per save.
        for (const [path, entry] of Object.entries(currFiles)) {
          if (!prev[path] || prev[path].content !== entry.content) {
            await writeOpfsFile(projectDir, path, entry.content)
          }
        }

        // Delete OPFS files that were removed from the store.
        // Handles deleteFile(), renameFile() (old path), and resetProject().
        for (const path of Object.keys(prev)) {
          if (!currFiles[path]) {
            await deleteOpfsFile(projectDir, path)
          }
        }

        // Always update meta — projectName may have changed
        await writeOpfsMeta(projectDir, {
          projectId: state.projectId,
          projectName: state.projectName,
        })

        // Advance the ref so the next save cycle diffs correctly
        prevFilesRef.current = currFiles

        setLastSaved(new Date())
        const statusAfterSave = useSyncStore.getState().status
        if (statusAfterSave !== 'drive-error') {
          setStatus(driveConnected ? 'syncing' : 'saved')
        }
      } catch (err) {
        console.warn('Could not save to OPFS:', err)
        useSyncStore.getState().setStatus('idle')
      }
    }, 5000)

  }, [files, hydrated])


  // ─── Emergency save on tab close / refresh ────────────────────────────────
  // OPFS writes are async and WILL be abandoned by the browser during beforeunload.
  // localStorage is synchronous and guaranteed to complete — it remains as the
  // emergency backup layer regardless of the primary storage backend.
  useEffect(() => {
    function handleUnload() {
      const state = useFileStore.getState()
      if (!state.hydrated) return

      // Flag that beforeunload fired. sessionStorage survives a refresh
      // but is wiped when the tab closes — load() uses this to decide
      // whether to write localStorage back into OPFS (tab-close only).
      sessionStorage.setItem('was_beforeunload', 'true')

      try {
        localStorage.setItem(
          'emergency-files-backup',
          JSON.stringify(state.files)
        )
        localStorage.setItem(
          'emergency-meta-backup',
          JSON.stringify({
            projectId: state.projectId,
            projectName: state.projectName,
          })
        )
      } catch {
        // localStorage quota exceeded — fail silently.
        // The 5-second debounced OPFS save will have caught most changes.
      }
    }

    window.addEventListener('beforeunload', handleUnload)
    return () => window.removeEventListener('beforeunload', handleUnload)

  }, [])

}