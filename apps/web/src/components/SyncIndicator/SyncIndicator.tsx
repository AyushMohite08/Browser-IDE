import { useSyncStore, type SyncStatus } from '../../store/syncStore'

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

const STATUS_CONFIG: Record<SyncStatus, {
  dot: string
  label: string
  pulse: boolean
}> = {

  idle:    { dot: 'bg-[#858585]', label: 'No changes', pulse: false },
  dirty:   { dot: 'bg-[#dcdcaa]', label: 'Unsaved changes', pulse: false },
  saving:  { dot: 'bg-[#569cd6]', label: 'Saving...', pulse: true },
  saved:   { dot: 'bg-[#4ec9b0]', label: 'Saved locally', pulse: false },
  syncing: { dot: 'bg-[#569cd6]', label: 'Syncing to Drive...', pulse: true },
  synced:  { dot: 'bg-[#4ec9b0]', label: 'Synced to Drive', pulse: false },
  'drive-error': { dot: 'bg-[#f48771]', label: 'Drive sync failed', pulse: false },

}

export function SyncIndicator() {
  const { status, lastSaved, errorMessage } = useSyncStore()
  const config = STATUS_CONFIG[status]

  return (
    <div className="flex items-center gap-2" title={errorMessage ?? undefined}>
      {/* Animated status dot */}
      <div className="relative flex items-center justify-center w-3 h-3">
        <div className={`w-2 h-2 rounded-full ${config.dot}`} />
        {config.pulse && (
          <div className={`absolute w-2 h-2 rounded-full ${config.dot} animate-ping opacity-75`} />
        )}
      </div>

      {/* Status label */}
      <span className="text-white text-[11px]">
        {config.label}
        {status === 'saved' && lastSaved && (
          <span className="text-white/60 ml-1">
            at {formatTime(lastSaved)}
          </span>
        )}
        {status === 'synced' && lastSaved && (
          <span className="text-white/60 ml-1">
            at {formatTime(lastSaved)}
          </span>
        )}
      </span>
    </div>
  )
}