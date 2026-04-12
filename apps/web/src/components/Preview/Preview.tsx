import { usePreviewStore } from '../../store/previewStore'

export function Preview() {
  const { url, status } = usePreviewStore()

  return (
    <div className="h-full flex flex-col bg-[#1e1e1e] border-l border-[#404040]">
      {/* Preview header */}
      <div className="flex items-center justify-between h-9 px-3 bg-[#252526] border-b border-[#404040] flex-shrink-0">
        <span className="text-[#cccccc] text-[11px] font-medium uppercase tracking-widest">Preview</span>
        <span className={`text-[10px] font-medium ${
          status === 'ready' ? 'text-[#4ec9b0]' :
          status === 'error' ? 'text-[#f48771]' :
          'text-[#858585]'
        }`}>
          {status === 'idle' && 'waiting'}
          {status === 'installing' && 'installing...'}
          {status === 'starting' && 'starting...'}
          {status === 'ready' && 'live'}
          {status === 'error' && 'error'}
        </span>
      </div>

      {/* iframe or status message */}
      <div className="flex-1 overflow-hidden">
        {url ? (
          <iframe
            src={url}
            className="w-full h-full border-none bg-white"
            title="preview"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-[#858585] text-xs">
            {status === 'installing' && 'Running npm install...'}
            {status === 'starting' && 'Starting dev server...'}
            {status === 'idle' && 'Preview will appear here'}
            {status === 'error' && 'Something went wrong — check terminal'}
          </div>
        )}
      </div>
    </div>
  )
}
