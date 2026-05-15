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
  errorMessage: string | null
  setStatus: (status: SyncStatus) => void
  setLastSaved: (date: Date) => void
  setDriveConnected: (connected: boolean) => void
  setError: (message: string | null) => void
}

export const useSyncStore = create<SyncStore>((set) => ({
  status: 'idle',
  lastSaved: null,
  driveConnected: false,
  errorMessage: null,

  setStatus: (status) => set({ status }),
  setLastSaved: (date) => set({ lastSaved: date }),
  setDriveConnected: (connected) => set({ driveConnected: connected }),
  setError: (message) => set({ errorMessage: message }),
}))

