import { useEffect, useState } from 'react'
import { useSyncStore } from '../../store/syncStore'
import { startDriveAuth } from '../../services/driveAuth'

export function Toast() {
  const { showToast, setShowToast } = useSyncStore()
  const [shouldRender, setShouldRender] = useState(false)
  const [animationClass, setAnimationClass] = useState('')

  useEffect(() => {
    if (showToast) {
      setShouldRender(true)
      setAnimationClass('animate-slide-up')

      // Auto-dismiss after 10 seconds (State 7)
      const timer = setTimeout(() => {
        handleDismiss()
      }, 10_000)

      return () => clearTimeout(timer)
    } else if (shouldRender) {
      // showToast was set to false externally (e.g. silent refresh succeeded in background)
      handleDismiss()
    }
  }, [showToast])

  function handleDismiss() {
    setAnimationClass('animate-slide-down')
    // Allow slide-down animation (300ms) to complete before unmounting
    setTimeout(() => {
      setShouldRender(false)
      setShowToast(false)
    }, 300)
  }

  function handleReconnect() {
    // Bug 9 fix: When the toast is visible, SESSION_CONNECTED_KEY has already been
    // removed by State 6b. Go straight to the full interactive popup.
    handleDismiss()
    console.log('[Toast] Reconnect clicked — opening full auth popup...')
    startDriveAuth()
  }

  if (!shouldRender) return null

  return (
    <div
      className={`fixed bottom-10 right-4 z-50 flex items-center justify-between gap-3 min-w-[300px] max-w-[350px] px-4 py-3 bg-[#252526] border border-[#f48771]/30 rounded-lg shadow-2xl text-[11px] text-[#cccccc] backdrop-blur-md select-none ${animationClass}`}
    >
      {/* Reconnect clickable area */}
      <div
        onClick={handleReconnect}
        className="flex items-center gap-2.5 cursor-pointer flex-1 hover:text-white group"
      >
        <span className="text-[#f48771] text-base group-hover:scale-110 transition-transform">⚠</span>
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold text-[#f48771] text-[12px]">Drive Connection Lost</span>
          <span>Click to reconnect and resume sync.</span>
        </div>
      </div>

      {/* Manual dismiss */}
      <button
        onClick={(e) => {
          e.stopPropagation()
          handleDismiss()
        }}
        className="text-[#858585] hover:text-[#cccccc] transition-colors p-1 cursor-pointer"
        title="Dismiss"
      >
        ✕
      </button>
    </div>
  )
}
