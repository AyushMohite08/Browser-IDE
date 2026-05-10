import MonacoEditor, { useMonaco } from '@monaco-editor/react'
import { languages } from 'monaco-editor'
import { useEffect } from 'react'
import { useFileStore } from '../../store/fileStore'

export function Editor() {

  const monaco = useMonaco()
  const { files, activeFile, updateFileContent } = useFileStore()
  const currentFile = files[activeFile]

  useEffect(() => {
    if (!monaco) return

    // Cast bypasses the type-level deprecation — runtime API is fully functional
    const monacoTs = (monaco as any).languages.typescript

    monacoTs.typescriptDefaults.setCompilerOptions({
      target: monacoTs.ScriptTarget.ESNext,
      jsx: monacoTs.JsxEmit.ReactJSX,
      jsxImportSource: 'react',
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
      moduleResolution: monacoTs.ModuleResolutionKind.NodeJs,
      baseUrl: 'file:///',
      paths: {},
      strict: false,
      skipLibCheck: true,
    })

    // Tell Monaco to show all diagnostics inline
    monacoTs.typescriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: false,
      noSyntaxValidation: false,
    })

    // Custom JSX-aware comment toggle (Ctrl+/)
    // Re-maps the default comment action for TSX files
    monaco.editor.addEditorAction({
      id: 'jsx-comment-toggle',
      label: 'Toggle JSX/TS Comment',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Slash],
      contextMenuGroupId: 'modification',
      run: (editor) => {
        const model = editor.getModel()
        if (!model) return

        const selection = editor.getSelection()
        if (!selection) return

        const lineContent = model.getLineContent(selection.startLineNumber).trim()

        // If line already has // comment — use default toggle
        if (lineContent.startsWith('//')) {
          editor.trigger('keyboard', 'editor.action.commentLine', null)
          return
        }

        // If line looks like JSX (starts with < or is inside JSX) — use {/* */}
        const fullLine = model.getLineContent(selection.startLineNumber)
        const isJSXLine = /^\s*</.test(fullLine) || /^\s*\{\/\*/.test(fullLine)

        if(isJSXLine) {

          const trimmed = fullLine.trim()
          if(trimmed.startsWith('{/*') && trimmed.endsWith('*/}')) {
            // Uncomment — remove {/* */} wrapper
            const uncommented = fullLine
              .replace(/\{\/\*\s?/, '')
              .replace(/\s?\*\/\}/, '')
            model.pushEditOperations(
              [],
              [{
                range: {
                  startLineNumber: selection.startLineNumber,
                  endLineNumber: selection.startLineNumber,
                  startColumn: 1,
                  endColumn: fullLine.length + 1,
                },
                text: uncommented,
              }],
              () => null
            )
          } else {
            // Comment — wrap in {/* */}
            const indent = fullLine.match(/^\s*/)?.[0] ?? ''
            const commented = `${indent}{/* ${trimmed} */}`
            model.pushEditOperations(
              [],
              [{
                range: {
                  startLineNumber: selection.startLineNumber,
                  endLineNumber: selection.startLineNumber,
                  startColumn: 1,
                  endColumn: fullLine.length + 1,
                },
                text: commented,
              }],
              () => null
            )
          }

        } else {
          // Default TS comment
          editor.trigger('keyboard', 'editor.action.commentLine', null)
        }
      },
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

