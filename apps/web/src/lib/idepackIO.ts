import { packProject, unpackProject, bundleToFileEntries, IDEPACK_EXTENSION } from './bundleEngine'
import { useFileStore } from '../store/fileStore'

// ── Download ──────────────────────────────────────────────────────────────────

export async function downloadProject(): Promise<void> {
  const { files, projectId, projectName } = useFileStore.getState()

  const compressed = await packProject(projectId, projectName, files)

  const blob = new Blob([compressed.buffer as ArrayBuffer], { type: 'application/x-idepack' })
  const url = URL.createObjectURL(blob)

  const a = document.createElement('a')
  a.href = url
  a.download = `${projectName.replace(/\s+/g, '-').toLowerCase()}${IDEPACK_EXTENSION}`
  a.click()

  URL.revokeObjectURL(url)
}

// ── Upload ────────────────────────────────────────────────────────────────────

export async function uploadProject(): Promise<void> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = IDEPACK_EXTENSION
    
    input.onchange = async () => {
      const file = input.files?.[0]
      if(!file) return resolve()

      try {
        const arrayBuffer = await file.arrayBuffer()
        const data = new Uint8Array(arrayBuffer)
        const bundle = await unpackProject(data)
        const fileEntries = bundleToFileEntries(bundle)

        // Load the unpacked project into the store
        useFileStore.setState({
          files: fileEntries,
          activeFile: 'src/App.tsx' in fileEntries
            ? 'src/App.tsx'
            : Object.keys(fileEntries)[0] ?? '',
          projectId: bundle.id,
          projectName: bundle.name,
        })

        // Immediately persist to IDB so refresh restores it
        const { set } = await import('idb-keyval')
        await set('browser-ide-files-v2', fileEntries)
        await set('browser-ide-meta-v2', { projectId: bundle.id, projectName: bundle.name })

        resolve()
      } catch(err: any) {
        alert(`Failed to open .idepack bundle file: ${err.message}`)
        reject(err)
      }
    }

    input.click()
  })
}