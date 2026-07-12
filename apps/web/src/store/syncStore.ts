import { create } from 'zustand'

export type SyncStatus = 
  | 'idle'        // No changes since last sync
  | 'dirty'       // unsaved changes (typing)
  | 'saving'      // writing to IndexedDB
  | 'saved'       // IndexedDB up to date, Drive not connected
  | 'syncing'     // pushing to Google Drive
  | 'synced'      // Drive matches local
  | 'drive-error' // Drive sync failed (could be offline or auth)

interface SyncStore {
  status: SyncStatus
  lastSaved: Date | null
  driveConnected: boolean
  driveError: boolean
  errorMessage: string | null
  showToast: boolean
  setStatus: (status: SyncStatus) => void
  setLastSaved: (date: Date) => void
  setDriveConnected: (connected: boolean) => void
  setDriveError: (error: boolean) => void
  setError: (message: string | null) => void
  setShowToast: (show: boolean) => void
}

export const useSyncStore = create<SyncStore>((set) => ({
  status: 'idle',
  lastSaved: null,
  driveConnected: false,
  driveError: false,
  errorMessage: null,
  showToast: false,

  setStatus: (status) => set({ status }),
  setLastSaved: (date) => set({ lastSaved: date }),
  setDriveConnected: (connected) => set({ driveConnected: connected }),
  setDriveError: (error) => set({ driveError: error }),
  setError: (message) => set({ errorMessage: message }),
  setShowToast: (show) => set({ showToast: show }),
}))
