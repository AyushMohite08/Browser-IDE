import { create } from 'zustand'

export interface FileEntry {
  path: string        // e.g. 'App.tsx'
  content: string     // the file's text content
  language: string    // 'typescript' | 'json' | 'css' etc.
}

interface FileStore {
  files: Record<string, FileEntry>   // path → FileEntry
  activeFile: string                 // which file is open
  setActiveFile: (path: string) => void
  updateFileContent: (path: string, content: string) => void
}

const INITIAL_FILES: Record<string, FileEntry> = {

  'App.tsx': {
    path: 'App.tsx',
    language: 'typescript',
    content: `import React, { useState } from 'react'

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
`,
  },

  'main.tsx': {
    path: 'main.tsx',
    language: 'typescript',
    content: `import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
`,
  },

  'index.css': {
    path: 'index.css',
    language: 'css',
    content: `body {
  margin: 0;
  font-family: sans-serif;
}
`,
  },

}

export const useFileStore = create<FileStore>((set) => ({
  files: INITIAL_FILES,
  activeFile: 'App.tsx',
  
  setActiveFile: (path) => set({ activeFile: path }),

  updateFileContent: (path, content) => 
    set((state) => ({
      files: {
        ...state.files,
        [path]: { ...state.files[path], content },
      },
  })),

}))