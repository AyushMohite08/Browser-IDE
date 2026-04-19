import MonacoEditor, { useMonaco } from '@monaco-editor/react'
import { useEffect } from 'react'
import { useFileStore } from '../../store/fileStore'

export function Editor() {

  const monaco = useMonaco()
  const { files, activeFile, updateFileContent } = useFileStore()
  const currentFile = files[activeFile]

  useEffect(() => {
    if (!monaco) return

    monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.ESNext,
      jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
      jsxImportSource: 'react',
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
      baseUrl: 'file:///',
      paths: {},
      strict: false,
      skipLibCheck: true,
    })

    // Tell Monaco to show all diagnostics inline
    monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: false,
      noSyntaxValidation: false,
    })

  }, [monaco])

  if(!currentFile) return null

  return (
    <MonacoEditor
      height="100%"
      path={`file:///${activeFile}`}
      language={currentFile.language}
      value={currentFile.content}
      theme="vs-dark"
      onChange={(value) => updateFileContent(activeFile, value ?? '')}
      options={{
        fontSize: 14,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 2,
        wordWrap: 'on',
      }}
    />
  )
}

