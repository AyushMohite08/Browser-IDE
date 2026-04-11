import MonacoEditor, { useMonaco } from '@monaco-editor/react'
import { useEffect } from 'react'

const STARTER_CODE = `import React, { useState } from 'react'

function App() {
  const [count, setCount] = useState(0)

  return (
    <div>
      <h1>Hello from the browser IDE!</h1>
      <button onClick={() => setCount(count + 1)}>
        Count: {count}
      </button>
    </div>
  )
}

export default App
`

export function Editor() {

  const monaco = useMonaco()

  useEffect(() => {
    if (!monaco) return

    monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.ESNext,
      jsx: monaco.languages.typescript.JsxEmit.React,
      jsxFactory: 'React.createElement',
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
    })
  }, [monaco])

  return (
    <MonacoEditor
      height="100%"
      defaultLanguage="typescript"
      defaultValue={STARTER_CODE}
      theme="vs-dark"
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

