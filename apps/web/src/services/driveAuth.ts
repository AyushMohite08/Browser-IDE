import { useSyncStore } from '../store/syncStore'
import { useFileStore } from '../store/fileStore'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata'
const SESSION_CONNECTED_KEY = 'drive_connected'
const REDIRECT_URI = `${window.location.origin}/oauth-callback.html`

let accessToken: string | null = null
let tokenExpiry: number | null = null

// ─── Internal helper: apply full State 6b transition ───────────────────────
function applyState6b(reason: string): void {
  console.warn(`[DriveAuth] Silent refresh failed (${reason}). Transitioning to State 6b.`)
  sessionStorage.removeItem(SESSION_CONNECTED_KEY)
  accessToken = null
  tokenExpiry = null

  const store = useSyncStore.getState()
  store.setDriveConnected(false)
  store.setDriveError(true)
  store.setStatus('drive-error')
  store.setError('Drive session expired. Click to reconnect.')
  store.setShowToast(true)
}

/**
 * Initiates the Google OAuth 2.0 Implicit Flow connection process (State 1 → 2a/2b).
 * Opens the authorization screen in a popup window.
 *
 * This matches the simple structure of the original working code:
 * It does not use Promises, timers, or window polling, which avoids
 * race conditions with COOP context-switching. The state updates
 * are handled asynchronously inside the message/storage event listeners.
 */
export function startDriveAuth(): void {
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: 'token',
    scope: SCOPE,
    prompt: 'consent',
  })

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`

  const popup = window.open(authUrl, 'google-auth', 'width=500,height=600,left=200,top=100')
  if (!popup) {
    alert('Popup was blocked. Please allow popups for this site and try again.')
    return
  }

  const channel = new BroadcastChannel('oauth-callback')

  const cleanup = () => {
    channel.close()
    window.removeEventListener('storage', storageHandler)
  }

  const handleSuccess = (token: string, expiresIn: string) => {
    cleanup()
    accessToken = token
    tokenExpiry = Date.now() + Number(expiresIn) * 1000
    sessionStorage.setItem(SESSION_CONNECTED_KEY, 'true')

    const store = useSyncStore.getState()
    store.setDriveConnected(true)
    store.setDriveError(false)
    store.setError(null)
    store.setShowToast(false)
    store.setStatus('saved') // Sync hook initiates sync when it sees driveConnected=true

    console.log('Google Drive connected successfully via Implicit Flow.')
  }

  const handleFailure = (errorMsg: string) => {
    cleanup()
    console.error('OAuth connection error:', errorMsg)
    const store = useSyncStore.getState()
    store.setStatus('drive-error')
    store.setDriveError(true)
    store.setError(`OAuth error: ${errorMsg}`)
    store.setShowToast(true)
  }

  // 1. Dual listener: localStorage storage events
  const storageHandler = (event: StorageEvent) => {
    if (event.key === 'oauth-callback-data' && event.newValue) {
      try {
        const data = JSON.parse(event.newValue)
        localStorage.removeItem('oauth-callback-data')
        
        if (data.error) {
          handleFailure(data.error)
        } else if (data.token) {
          handleSuccess(data.token, data.expiresIn)
        }
      } catch (e) {
        console.error('[DriveAuth] Error parsing storage event data:', e)
      }
    }
  }
  window.addEventListener('storage', storageHandler)

  // 2. Dual listener: BroadcastChannel
  channel.onmessage = (event) => {
    const { token, expiresIn, error } = event.data
    if (error) {
      handleFailure(error)
    } else if (token) {
      handleSuccess(token, expiresIn)
    }
  }
}

/**
 * Attempts a silent token refresh (State 5 → 6a/6b).
 * Uses prompt=none in a small hidden popup.
 */
export function refreshToken(force = false): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!isSessionConnected()) {
      reject(new Error('No Google Drive session is currently connected.'))
      return
    }

    if (force) {
      accessToken = null
      tokenExpiry = null
    } else {
      const currentToken = getAccessToken()
      if (currentToken) {
        resolve(currentToken)
        return
      }
    }

    console.log('[DriveAuth] Attempting silent token refresh (prompt=none)...')

    const params = new URLSearchParams({
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      response_type: 'token',
      scope: SCOPE,
      prompt: 'none',
    })

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`

    const popup = window.open(authUrl, 'google-auth-silent', 'width=10,height=10,left=-100,top=-100')
    if (!popup) {
      applyState6b('silent popup blocked by browser')
      reject(new Error('Silent refresh popup was blocked by browser.'))
      return
    }

    const channel = new BroadcastChannel('oauth-callback')
    let settled = false

    const cleanup = () => {
      clearTimeout(timeout)
      channel.close()
      window.removeEventListener('storage', storageHandler)
    }

    const handleSuccess = (token: string, expiresIn: string) => {
      if (settled) return
      settled = true
      cleanup()

      accessToken = token
      tokenExpiry = Date.now() + Number(expiresIn) * 1000
      sessionStorage.setItem(SESSION_CONNECTED_KEY, 'true')

      const store = useSyncStore.getState()
      store.setDriveConnected(true)
      store.setDriveError(false)
      store.setError(null)
      store.setShowToast(false)

      console.log('[DriveAuth] Silent token refresh succeeded.')
      resolve(token)
    }

    const handleFailure = (reason: string) => {
      if (settled) return
      settled = true
      cleanup()

      applyState6b(reason)
      reject(new Error(`Silent OAuth refresh failed: ${reason}`))
    }

    // 1. Dual listener: localStorage storage events
    const storageHandler = (event: StorageEvent) => {
      if (event.key === 'oauth-callback-data' && event.newValue) {
        try {
          const data = JSON.parse(event.newValue)
          localStorage.removeItem('oauth-callback-data')
          
          if (data.error) {
            handleFailure(data.error)
          } else if (data.token) {
            handleSuccess(data.token, data.expiresIn)
          }
        } catch (e) {
          console.error('[DriveAuth] Error parsing storage event data:', e)
        }
      }
    }
    window.addEventListener('storage', storageHandler)

    // 2. Dual listener: BroadcastChannel
    channel.onmessage = (event) => {
      const { token, expiresIn, error } = event.data
      if (error) {
        handleFailure(error)
      } else if (token) {
        handleSuccess(token, expiresIn)
      } else {
        handleFailure('No token returned in silent refresh.')
      }
    }

    // 3. Timeout check (15 seconds)
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true
        cleanup()
        popup.close()
        applyState6b('silent refresh timed out after 15s')
        reject(new Error('Silent token refresh timed out.'))
      }
    }, 15_000)
  })
}

export function getAccessToken(): string | null {
  if (!accessToken) return null
  if (tokenExpiry && Date.now() > tokenExpiry) {
    accessToken = null
    tokenExpiry = null
    return null
  }
  return accessToken
}

export function isAuthenticated(): boolean {
  return getAccessToken() !== null
}

export function isSessionConnected(): boolean {
  return sessionStorage.getItem(SESSION_CONNECTED_KEY) === 'true'
}

/**
 * Performs an explicit disconnect (State 9).
 */
export function signOut(): void {
  accessToken = null
  tokenExpiry = null
  sessionStorage.removeItem(SESSION_CONNECTED_KEY)

  const projectId = useFileStore.getState().projectId
  if (projectId) {
    sessionStorage.removeItem(`drive_file_id_${projectId}`)
  }

  const store = useSyncStore.getState()
  store.setDriveConnected(false)
  store.setDriveError(false)
  store.setStatus('saved')
  store.setError(null)
  store.setShowToast(false)

  console.log('[DriveAuth] Google Drive explicitly disconnected.')
}