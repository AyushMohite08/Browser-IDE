import { useEffect } from 'react'
import { useSyncStore } from '../store/syncStore'
import { isSessionConnected, refreshToken } from '../services/driveAuth'

export function useDriveAuth() {
  useEffect(() => {
    if (isSessionConnected()) {
      // State 10: Boot recovery
      // Immediately restore connected UI state to prevent button flashes/shift
      useSyncStore.getState().setDriveConnected(true)
      
      // Attempt silent refresh in background after 1 second
      const timer = setTimeout(async () => {
        try {
          await refreshToken()
        } catch (err) {
          console.warn('[DriveAuth Boot] Silent refresh on boot failed:', err)
          // driveAuth.ts already handles the State 6b transition (toast, driveError = true)
        }
      }, 1000)

      return () => clearTimeout(timer)
    }
  }, [])
}