import { useFileStore, INITIAL_FILES } from '../../store/fileStore'
import { clearPersistedFiles } from '../../hooks/useFilePersistence'
import { SUPPORTED_EXTENSIONS, PROTECTED_FILES } from '../../lib/fileUtils'

export function Toolbar() {
  const { addFile, resetProject, files } = useFileStore()

  function handleNewFile() {
    const name = window.prompt('File path (e.g. src/components/Button.tsx):')
    if (!name || !name.trim()) return

    const trimmed = name.trim().replace(/^\/+/, '').replace(/\/+$/, '') // strip leading and trailing slashes

    // Each segment must be valid, separated by /
    const segments = trimmed.split('/')
    const segmentPattern = /^[a-zA-Z0-9_\-\.]+$/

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

    // const validPattern = /^[a-zA-Z0-9_\-]+(\.[a-zA-Z0-9]+)+$/
    // if (!validPattern.test(trimmed)) {
    //   alert('Invalid file path.\n\nExamples:\n• Button.tsx\n• src/components/Button.tsx\n• styles/theme.css \n\nOr \n\nInvalid file name.\n\nRules:\n• Must have an extension (e.g. Button.tsx)\n• Only letters, numbers, hyphens, underscores\n• No spaces or special characters')
    //   return
    // }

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