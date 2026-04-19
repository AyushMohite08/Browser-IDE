import { useEffect } from 'react'
import { useMonaco } from '@monaco-editor/react'
import { useFileStore } from '../store/fileStore'

export function useMonacoModels() {
  const monaco = useMonaco()
  const files = useFileStore((s) => s.files)

  useEffect(() => {
    if (!monaco) return

    Object.values(files).forEach((file) => {
      const uri = monaco.Uri.parse(`file:///${file.path}`)
      const existing = monaco.editor.getModel(uri)

      if (existing) {
        // Model exists — update content only if it has changed
        // (avoids resetting cursor position on every keystroke)
        if (existing.getValue() !== file.content) {
          existing.setValue(file.content)
        }
      } else {
        // Model doesn't exist yet — create it
        monaco.editor.createModel(file.content, file.language, uri)
      }
    })

    // Clean up models for files that were deleted
    monaco.editor.getModels().forEach((model) => {
      const path = model.uri.path.replace(/^\//, '') // strip leading /
      if (!files[path]) {
        model.dispose()
      }
    })

  }, [monaco, files])

}