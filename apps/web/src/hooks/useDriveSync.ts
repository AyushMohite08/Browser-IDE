import { useEffect, useRef } from 'react'
import { useFileStore } from '../store/fileStore'
import { useSyncStore } from '../store/syncStore'
import { getAccessToken, refreshToken, isSessionConnected } from '../services/driveAuth'
import { findProjectFile, uploadProjectToDrive, downloadProjectFromDrive, DriveApiError } from '../services/driveSync'
import { getProjectDir, clearProjectDir, writeAllOpfsFiles, writeOpfsMeta } from '../lib/opfs'
import { bundleToFileEntries } from '../lib/bundleEngine'

export function useDriveSync() {
  // Destructure hydrated state to ensure we wait for OPFS metadata loading before running sync operations
  const { files, projectId, projectName, hydrated } = useFileStore()
  const { driveConnected, status, setStatus, setError } = useSyncStore()

  const driveFileIdRef = useRef<string | null>(null)
  const isInitialSyncDoneRef = useRef<boolean>(false)
  const isSyncingRef = useRef<boolean>(false)

  // ─── Helper: run a Drive API operation with automatic 401 retry ─────────────
  async function runWithRetry<T>(operation: (token: string) => Promise<T>): Promise<T> {
    let token = getAccessToken()
    if (!token) {
      console.log('[DriveSync] No token in memory — attempting silent refresh before operation...')
      token = await refreshToken() // throws → State 6b if session gone
    }

    try {
      return await operation(token)
    } catch (err: any) {
      if (err instanceof DriveApiError && err.status === 401 && isSessionConnected()) {
        console.warn('[DriveSync] 401 received — forcing silent refresh and retrying...')
        const refreshedToken = await refreshToken(true) // throws → State 6b if refresh fails
        console.log('[DriveSync] Forced silent refresh succeeded. Retrying operation...')
        return await operation(refreshedToken)
      }
      throw err
    }
  }

  // ─── Effect 1: Restore cached file ID on mount / on Drive connect ──────────
  // Guarded by 'hydrated' to ensure we only search using the real, persisted projectId
  useEffect(() => {
    if (!hydrated) return

    if (driveConnected && projectId) {
      const cached = sessionStorage.getItem(`drive_file_id_${projectId}`)
      if (cached) {
        driveFileIdRef.current = cached
        isInitialSyncDoneRef.current = true

        // Mark as synced if we're in a resting state
        const currentStatus = useSyncStore.getState().status
        if (currentStatus === 'idle' || currentStatus === 'saved') {
          useSyncStore.getState().setStatus('synced')
        }
        console.log('[DriveSync] Restored file ID from sessionStorage:', cached)
      }
    }
  }, [driveConnected, projectId, hydrated])

  // ─── Effect 2: Initial sync when Drive becomes connected ───────────────────
  // Guarded by 'hydrated' to prevent race conditions during page reload bootstrap
  useEffect(() => {
    if (!hydrated) return

    if (!driveConnected) {
      // Reset refs when Drive disconnects
      isInitialSyncDoneRef.current = false
      driveFileIdRef.current = null
      return
    }

    // Effect 1 may have already restored state from sessionStorage
    if (isInitialSyncDoneRef.current) return

    async function initialSync() {
      try {
        setStatus('syncing')
        console.log('[DriveSync] Starting initial sync for project:', projectId)

        const fileId = await runWithRetry((t) => findProjectFile(t, projectId))

        if (fileId) {
          driveFileIdRef.current = fileId
          sessionStorage.setItem(`drive_file_id_${projectId}`, fileId)
          console.log('[DriveSync] Existing file found on Drive:', fileId)

          const loadFromDrive = window.confirm(
            'An existing backup of this project was found on Google Drive.\n\n' +
              '• Click OK to LOAD the backup from Google Drive (replaces local files).\n' +
              '• Click Cancel to OVERWRITE Google Drive with your current local files.'
          )

          if (loadFromDrive) {
            console.log('[DriveSync] Loading project from Google Drive...')
            const bundle = await runWithRetry((t) => downloadProjectFromDrive(t, fileId))
            const fileEntries = bundleToFileEntries(bundle)

            useFileStore.setState({
              files: fileEntries,
              activeFile: 'src/App.tsx' in fileEntries
                ? 'src/App.tsx'
                : Object.keys(fileEntries)[0] ?? '',
              projectId: bundle.id,
              projectName: bundle.name,
            })

            // Clear the OPFS project directory first so any files removed upstream
            // in Drive do not ghost locally, then write all Drive files fresh.
            const localProjectId = useFileStore.getState().projectId
            await clearProjectDir(localProjectId)
            const projectDir = await getProjectDir(localProjectId)
            await writeAllOpfsFiles(projectDir, fileEntries)
            await writeOpfsMeta(projectDir, { projectId: bundle.id, projectName: bundle.name })
            // Keep localStorage in sync — fileStore reads this at module init on next boot
            localStorage.setItem('browser-ide-project-id', bundle.id)

            console.log('[DriveSync] Loaded project from Drive.')
          } else {
            console.log('[DriveSync] Overwriting Drive with local files...')
            await runWithRetry((t) =>
              uploadProjectToDrive(t, projectId, projectName, files, fileId)
            )
          }
        } else {
          console.log('[DriveSync] No existing file on Drive — creating new...')
          const newFileId = await runWithRetry((t) =>
            uploadProjectToDrive(t, projectId, projectName, files, null)
          )
          driveFileIdRef.current = newFileId
          sessionStorage.setItem(`drive_file_id_${projectId}`, newFileId)
          console.log('[DriveSync] Created new file on Drive:', newFileId)
        }

        isInitialSyncDoneRef.current = true
        setStatus('synced')
      } catch (err: any) {
        console.error('[DriveSync] Initial sync failed:', err)

        const currentState = useSyncStore.getState()
        if (!currentState.driveError) {
          setStatus('drive-error')
          setError(err.message || 'Initial sync failed.')
          currentState.setDriveError(true)
          currentState.setShowToast(true)
        }
      }
    }

    initialSync()
  }, [driveConnected, projectId, hydrated])

  // ─── Effect 3: Auto-sync when status becomes 'syncing' ─────────────────────
  // Guarded by 'hydrated' to ensure we only write to Google Drive with the correct projectId
  useEffect(() => {
    if (!hydrated) return

    // Only react to explicit 'syncing' status, and only one at a time
    if (status !== 'syncing' || isSyncingRef.current) return

    // Wait until initial sync has completed
    if (!isInitialSyncDoneRef.current) {
      setStatus('saved')
      return
    }

    if (!driveConnected) {
      setStatus('saved')
      return
    }

    async function syncChanges() {
      isSyncingRef.current = true
      try {
        console.log('[DriveSync] Auto-syncing to Google Drive...')
        const fileId = driveFileIdRef.current

        const savedFileId = await runWithRetry((t) =>
          uploadProjectToDrive(t, projectId, projectName, files, fileId)
        )

        driveFileIdRef.current = savedFileId
        sessionStorage.setItem(`drive_file_id_${projectId}`, savedFileId)
        setStatus('synced')
        console.log('[DriveSync] Auto-sync complete.')
      } catch (err: any) {
        console.error('[DriveSync] Auto-sync failed:', err)

        const currentState = useSyncStore.getState()
        if (!currentState.driveError) {
          setStatus('drive-error')
          setError(err.message || 'Auto-sync failed.')
          currentState.setDriveError(true)
          currentState.setShowToast(true)
        }
      } finally {
        isSyncingRef.current = false
      }
    }

    syncChanges()
  }, [status, files, projectId, projectName, driveConnected, hydrated])
}
