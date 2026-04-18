import { useFileStore, INITIAL_FILES } from '../../store/fileStore'
import { clearPersistedFiles } from '../../hooks/useFilePersistence'

const VITE_CONFIG_FILES = new Set([
  'vite.config.ts', 
  'vite.config.js', 
  'package.json', 
  // 'index.html'
])

export function Toolbar() {
  const { addFile, resetProject, files } = useFileStore()

  function handleNewFile() {
    const name = window.prompt('File name (e.g. utils.ts, styles.css):')

    if (!name || !name.trim()) return

    const trimmed = name.trim()

    // Must have a name and a valid extension
    const validPattern = /^[a-zA-Z0-9_\-]+(\.[a-zA-Z0-9]+)+$/
    if (!validPattern.test(trimmed)) {
      alert('Invalid file name.\n\nRules:\n• Must have an extension (e.g. Button.tsx)\n• Only letters, numbers, hyphens, underscores\n• No spaces or special characters')
      return
    }

    // Block config files — editing them breaks the dev server
    if (VITE_CONFIG_FILES.has(trimmed)) {
      alert(`"${trimmed}" is a configuration file and cannot be created manually.`)
      return
    }

    if(files[trimmed]) {
      alert(`File "${trimmed}" already exists.`)
      return
    }

    const ext = trimmed.split('.').pop() ?? ''

    const SUPPORTED_EXTENSIONS: Record<string, string> = {
      ts: 'typescript',
      tsx: 'typescript',
      js: 'javascript',
      jsx: 'javascript',
      css: 'css',
      json: 'json',
      html: 'html',
      md: 'markdown',
      txt: 'text',
    }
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
    await clearPersistedFiles()
    resetProject()
  }

  return (
    <div className="flex items-center gap-2 px-3 py-2 border-b border-[#404040] bg-[#252526]">
      <button
        onClick={handleNewFile}
        className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#cccccc] bg-[#3c3c3c] hover:bg-[#4c4c4c] rounded transition-colors select-none"
      >
        + New file
      </button>
      <button
        onClick={handleReset}
        className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#858585] 
        bg-[#2c2c2c] hover:text-[#f48771] hover:bg-[#3c3c3c] rounded transition-colors select-none ml-auto"
      >
        Reset
      </button>
    </div>
  )
}