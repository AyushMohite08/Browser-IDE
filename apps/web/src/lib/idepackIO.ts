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

        // Immediately persist to OPFS so a refresh restores the imported project
        const { getProjectDir, clearProjectDir, writeAllOpfsFiles, writeOpfsMeta } = await import('./opfs')
        const localProjectId = useFileStore.getState().projectId
        // Clear first so ghost files from the previous project don't persist
        await clearProjectDir(localProjectId)
        const projectDir = await getProjectDir(localProjectId)
        await writeAllOpfsFiles(projectDir, fileEntries)
        await writeOpfsMeta(projectDir, { projectId: bundle.id, projectName: bundle.name })
        // Keep localStorage in sync — fileStore reads this at module init on next boot
        localStorage.setItem('browser-ide-project-id', bundle.id)

        resolve()
      } catch(err: any) {
        alert(`Failed to open .idepack bundle file: ${err.message}`)
        reject(err)
      }
    }

    input.click()
  })
}