import { useState } from 'react'
import { useFileStore } from '../../store/fileStore'
import { clearPersistedFiles, cancelPendingPersistence } from '../../hooks/useFilePersistence'
import { SUPPORTED_EXTENSIONS, PROTECTED_FILES } from '../../lib/fileUtils'
import { downloadProject, uploadProject } from '../../lib/idepackIO'
import { useSyncStore } from '../../store/syncStore'
import { startDriveAuth, signOut } from '../../services/driveAuth'
// import { useAuthStore } from '../../store/authStore'

export function Toolbar() {
  const { addFile, resetProject, files } = useFileStore()
  const { driveConnected, driveError, status } = useSyncStore()

  function handleNewFile() {
    const name = window.prompt('File path (e.g. src/components/Button.tsx):')
    if (!name || !name.trim()) return

    const trimmed = name.trim().replace(/^\/+/, '').replace(/\/+$/, '').replace(/\r/g, '') // strip leading and trailing slashes

    console.log('Input:', JSON.stringify(trimmed))

    // Each segment must be valid, separated by /
    const segments = trimmed.split('/')
    const segmentPattern = /^[a-zA-Z0-9_\-\.]+$/

    const invalidSegment = segments.find(s => !segmentPattern.test(s))
    if (invalidSegment) {
      alert(`Invalid segment "${invalidSegment}".\n\nOnly letters, numbers, hyphens, underscores allowed.`)
      return
    }

    // Must have a name and a valid extension
    if (
      segments.length === 0 ||
      segments.some((s) => !segmentPattern.test(s)) ||
      !trimmed.includes('.')
    ) {
      alert(
        'Invalid file path.\n\nExamples:\n• Button.tsx\n• src/components/Button.tsx\n• src/styles/theme.css \n\nRules:\n• Must have an extension\n• Only letters, numbers, hyphens, underscores\n• No spaces or special characters'
      )
      return
    }  

    // Block config files — editing them breaks the dev server
    if (PROTECTED_FILES.has(trimmed)) {
      alert(`"${trimmed}" is a protected configuration file.`)
      return
    }

    if(files[trimmed]) {
      alert(`File "${trimmed}" already exists.`)
      return
    }

    const ext = trimmed.split('.').pop() ?? ''
    // check for unsupported files names or extensions and proper placement of dot
    if (!SUPPORTED_EXTENSIONS[ext]) {
      alert(`".${ext}" files are not supported.\n\nSupported: .ts .tsx .js .jsx .css .json .html .md .txt`)
      return
    }
    
    addFile(trimmed, SUPPORTED_EXTENSIONS[ext])
  }

  async function handleReset() {
    const confirmed = window.confirm(
      'Reset project to starter files? All your changes will be lost.'
    )
    if(!confirmed) return

    // Cancel any pending debounced save first
    cancelPendingPersistence()


    // Clear IDB first
    await clearPersistedFiles()

    // Then reset store — this will trigger a fresh IDB save of starter files
    resetProject()   
    window.location.reload()
  }

  async function handleDownload() {
    try {
      await downloadProject()
    } catch(err) {
      alert(`Download failed: ${err.message}`)
    }
  }

  async function handleUpload() {
    const confirmed = window.confirm('Opening a .idepack file will replace your current project. Continue?')

    if(!confirmed) return
    try {
      await uploadProject()
    } catch {}
  }

  function handleDriveConnect() {
    if (driveError) {
      console.log('[Toolbar] Reconnect clicked — opening full auth popup...')
      startDriveAuth()
      return
    }

    if (driveConnected) return // already connected and healthy — do nothing

    startDriveAuth()
  }

  function handleDriveDisconnect() {
    const confirmed = window.confirm(
      'Disconnect Google Drive? Your files will still be saved locally.'
    )
    if (!confirmed) return
    signOut()
  }

  return (
    <div className="flex flex-col border-b border-[#404040] bg-[#252526]">

      {/* Row 1 — file actions */}
      <div className="flex items-center gap-2 px-3 py-2">
        <button onClick={handleNewFile}
          className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#cccccc] bg-[#3c3c3c] hover:bg-[#4c4c4c] rounded transition-colors select-none">
          + New file
        </button>
        <button onClick={handleReset}
          className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#858585] hover:text-[#f48771] hover:bg-[#3c3c3c] rounded transition-colors select-none ml-auto">
          Reset
        </button>
      </div>

      {/* Row 2 — project actions */}
      <div className="flex items-center gap-2 px-3 pb-2">
        <button onClick={handleDownload}
          className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#cccccc] bg-[#3c3c3c] hover:bg-[#4c4c4c] rounded transition-colors select-none"
          title="Download as .idepack">
          ↓ Download
        </button>
        <button onClick={handleUpload}
          className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#cccccc] bg-[#3c3c3c] hover:bg-[#4c4c4c] rounded transition-colors select-none"
          title="Open .idepack file">
          ↑ Open
        </button>
      </div>

      {/* Row 3 — Drive sync */}
      <div className="flex items-center gap-2 px-3 pb-2">
        {driveError ? (
          // State 6b / 7: Session expired — show reconnect button
          <button
            onClick={handleDriveConnect}
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#f48771] bg-[#3c3c3c] hover:bg-[#4c4c4c] rounded transition-colors select-none w-full justify-center cursor-pointer font-medium"
            title="Drive connection lost. Click to reconnect."
          >
            ⚠ Drive disconnected
          </button>
        ) : driveConnected ? (
          // State 3 / 4: Connected and healthy
          <button
            onClick={handleDriveDisconnect}
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#4ec9b0] bg-[#3c3c3c] hover:bg-[#4c4c4c] rounded transition-colors select-none w-full justify-center cursor-pointer"
          >
            ✓ Drive connected
          </button>
        ) : (
          // State 0 / 11: Not connected
          <button
            onClick={handleDriveConnect}
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#cccccc] bg-[#3c3c3c] hover:bg-[#4c4c4c] rounded transition-colors select-none w-full justify-center cursor-pointer"
          >
            Connect Google Drive
          </button>
        )}
      </div>

    </div>
  )
}