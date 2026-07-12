import { useEffect, useRef } from 'react'
import { useFileStore } from '../store/fileStore'
import { useSyncStore } from '../store/syncStore'
import { getAccessToken, refreshToken, isSessionConnected } from '../services/driveAuth'
import { findProjectFile, uploadProjectToDrive, downloadProjectFromDrive, DriveApiError } from '../services/driveSync'
import { set as idbSet } from 'idb-keyval'
import { bundleToFileEntries } from '../lib/bundleEngine'

export function useDriveSync() {
  const { files, projectId, projectName } = useFileStore()
  const { driveConnected, status, setStatus, setError } = useSyncStore()

  const driveFileIdRef = useRef<string | null>(null)
  const isInitialSyncDoneRef = useRef<boolean>(false)
  const isSyncingRef = useRef<boolean>(false)

  // ─── Helper: run a Drive API operation with automatic 401 retry ─────────────
  // If the in-memory token is expired, silent refresh is attempted first.
  // If the operation returns 401, a forced silent refresh is attempted and the
  // operation is retried once. If either refresh fails, the error propagates and
  // driveAuth.ts handles the State 6b transition (driveError = true, toast, etc.).
  async function runWithRetry<T>(operation: (token: string) => Promise<T>): Promise<T> {
    // Get a valid token, refreshing silently if needed
    let token = getAccessToken()
    if (!token) {
      console.log('[DriveSync] No token in memory — attempting silent refresh before operation...')
      token = await refreshToken() // throws → State 6b if session gone
    }

    try {
      return await operation(token)
    } catch (err: any) {
      // Bug 6 fix: only retry on 401 AND only if the session still exists.
      // If the first refreshToken() call already triggered State 6b (removed
      // SESSION_CONNECTED_KEY), we must not call refreshToken(true) again —
      // it would immediately reject and double-fire State 6b transitions.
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
  // Handles State 10 (page refresh while connected) and State 3 restoration.
  // If the file ID is already in sessionStorage, we can skip the initial sync
  // prompt entirely.
  useEffect(() => {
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
  }, [driveConnected, projectId])

  // ─── Effect 2: Initial sync when Drive becomes connected ───────────────────
  // Dependency array: [driveConnected, projectId] ONLY.
  //
  // Bug 4 fix: 'status' was previously in the dep array, causing an infinite
  // re-fire loop:
  //   startDriveAuth() sets status='saved' → this effect fires
  //   initialSync() calls setStatus('syncing') → triggers re-render
  //   status changed → effect tries to re-fire while first run is still going
  //
  // 'driveConnected' flipping to true is sufficient to re-trigger initial sync
  // after a reconnect. When driveConnected flips to false (error/disconnect),
  // the guard below resets the refs, so the next true flip starts clean.
  useEffect(() => {
    if (!driveConnected) {
      // Reset refs when Drive disconnects (State 9 / State 6b)
      isInitialSyncDoneRef.current = false
      driveFileIdRef.current = null
      return
    }

    // Effect 1 may have already restored state from sessionStorage (State 10)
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

            await idbSet('browser-ide-files-v2', fileEntries)
            await idbSet('browser-ide-meta-v2', { projectId: bundle.id, projectName: bundle.name })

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

        // If driveAuth.ts already transitioned to State 6b, don't overwrite those
        // store values — they're already correct (driveConnected=false, driveError=true,
        // showToast=true). Only apply the generic drive-error if State 6b wasn't set.
        const currentState = useSyncStore.getState()
        if (!currentState.driveError) {
          // Bug 5 fix: non-auth errors (e.g. network drop) also set driveError + toast
          setStatus('drive-error')
          setError(err.message || 'Initial sync failed.')
          currentState.setDriveError(true)
          currentState.setShowToast(true)
        }
      }
    }

    initialSync()
  }, [driveConnected, projectId]) // Bug 4 fix: no 'status' here

  // ─── Effect 3: Auto-sync when status becomes 'syncing' (State 4) ───────────
  // Triggered by the file persistence hook when files are saved to IndexedDB.
  useEffect(() => {
    // Only react to explicit 'syncing' status, and only one at a time
    if (status !== 'syncing' || isSyncingRef.current) return

    // Wait until initial sync has completed
    if (!isInitialSyncDoneRef.current) {
      setStatus('saved') // revert — not ready yet
      return
    }

    if (!driveConnected) {
      setStatus('saved') // revert — Drive not connected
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

        // If driveAuth.ts already transitioned to State 6b, don't overwrite.
        const currentState = useSyncStore.getState()
        if (!currentState.driveError) {
          // Bug 5 fix: non-auth errors also show the error state and toast
          setStatus('drive-error')
          setError(err.message || 'Auto-sync failed.')
          currentState.setDriveError(true)
          currentState.setShowToast(true)
        }
        // NOTE: Known limitation — no automatic retry when network recovers.
        // The user must make a file change to trigger another sync cycle (Phase 6).
      } finally {
        isSyncingRef.current = false
      }
    }

    syncChanges()
  }, [status, files, projectId, projectName, driveConnected])
}
