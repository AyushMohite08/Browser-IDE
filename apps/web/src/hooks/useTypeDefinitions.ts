import { languages } from 'monaco-editor'
import { useEffect } from 'react'
import { useMonaco } from '@monaco-editor/react'

// These are the type definition files we fetch from CDN
// and register with Monaco's TypeScript worker
const TYPE_SOURCES = [
  {
    url: 'https://unpkg.com/@types/react@18/index.d.ts',
    path: 'file:///node_modules/@types/react/index.d.ts',
  },
  {
    url: 'https://unpkg.com/@types/react@18/jsx-runtime.d.ts',
    path: 'file:///node_modules/@types/react/jsx-runtime.d.ts',
  },
  {
    url: 'https://unpkg.com/@types/react@18/global.d.ts',
    path: 'file:///node_modules/@types/react/global.d.ts',
  },
  {
    url: 'https://unpkg.com/@types/react-dom@18/index.d.ts',
    path: 'file:///node_modules/@types/react-dom/index.d.ts',
  },
]

export function useTypeDefinitions() {
  const monaco = useMonaco()

  useEffect(() => {
    if (!monaco) return

    // Cast bypasses the type-level deprecation — runtime API is fully functional
    const monacoTs = (monaco as any).languages.typescript

    TYPE_SOURCES.forEach(async ({url, path}) => {
      try {
        const res = await fetch(url)
        if (!res.ok) return
        const content = await res.text()

        monacoTs.typescriptDefaults.addExtraLib(content, path)

      } catch (err) {
        // Types unavailable offline — IntelliSense still works, just without
        // React-specific types
      }
    })

  }, [monaco])

}