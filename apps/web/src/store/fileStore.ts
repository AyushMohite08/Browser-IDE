import { create } from 'zustand'

export interface FileEntry {
  path: string        // e.g. 'App.tsx'
  content: string     // the file's text content
  language: string    // 'typescript' | 'json' | 'css' etc.
}

interface FileStore {
  files: Record<string, FileEntry>   // path → FileEntry
  activeFile: string                 // which file is open
  hydrated: boolean                  // prevents the app from booting the WebContainer before OPFS has finished loading
  projectId: string                  // permanent project identity — stable via localStorage
  projectName: string                // human readable 
  setActiveFile: (path: string) => void
  updateFileContent: (path: string, content: string) => void
  setFiles: (files: Record<string, FileEntry>) => void
  setHydrated: (value: boolean) => void
  addFile: (path: string, language: string) => void
  resetProject: () => void
  deleteFile: (path: string) => void
  renameFile: (oldPath: string, newPath: string) => void
  setProjectName: (name: string) => void
}

export const INITIAL_FILES: Record<string, FileEntry> = {

  'index.html': {
    path: 'index.html',
    language: 'html',
    content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>App</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
  },

  'package.json': {
    path: 'package.json',
    language: 'json',
    content: JSON.stringify({
      name: 'user-project',
      private: true,
      version: '0.0.0',
      type: 'module',
      scripts: {
        dev: 'vite',
        build: 'vite build',
      },
      dependencies: {
        react: '^18.3.1',
        'react-dom': '^18.3.1',
      },
      devDependencies: {
        '@vitejs/plugin-react': '^4.3.4',
        vite: '^6.3.5',
      },
    }, null, 2),
  },

  'vite.config.ts': {
    path: 'vite.config.ts',
    language: 'typescript',
    content: `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
})
`,
  },

  'src/main.tsx': {
    path: 'src/main.tsx',
    language: 'typescript',
    content: `import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
`,
  },

  'src/App.tsx': {
    path: 'src/App.tsx',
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

  'src/index.css': {
    path: 'src/index.css',
    language: 'css',
    content: `body {
  margin: 0;
  font-family: sans-serif;
}
`,
  },

}

export const useFileStore = create<FileStore>((set) => ({
  projectId: (() => {
    // Read the stable project ID from localStorage synchronously at module init.
    // On first ever open there is no stored ID, so we generate one and persist it.
    // This value is used as the OPFS directory name and the Drive bundle identifier.
    const stored = localStorage.getItem('browser-ide-project-id')
    if (stored) return stored
    const fresh = crypto.randomUUID()
    localStorage.setItem('browser-ide-project-id', fresh)
    return fresh
  })(),
  projectName: 'My Project',
  files: INITIAL_FILES,
  activeFile: 'src/App.tsx',
  hydrated: false,

  setActiveFile: (path) => set({ activeFile: path }),

  updateFileContent: (path, content) =>
    set((state) => ({
      files: {
        ...state.files,
        [path]: { ...state.files[path], content },
      },
    })),

  setFiles: (files) => set({ files }),
  setHydrated: (value) => set({ hydrated: value }),

  addFile: (path, language) =>
    set((state) => ({
      files: {
        ...state.files,
        [path]: { path, language, content: '' },
      },
      activeFile: path,
    })),

  resetProject: () =>
    set({
      files: INITIAL_FILES,
      activeFile: 'src/App.tsx',
    }),

  deleteFile: (path) =>
    set((state) => {
      const newFiles = { ...state.files }
      delete newFiles[path]
      return {
        files: newFiles,
        activeFile: state.activeFile === path
          ? Object.keys(newFiles)[0] ?? ''
          : state.activeFile,
      }
    }),

  renameFile: (oldPath, newPath) =>
    set((state) => {
      const newFiles = { ...state.files }
      const entry = newFiles[oldPath]
      if (!entry) return state
      newFiles[newPath] = { ...entry, path: newPath }
      delete newFiles[oldPath]
      return {
        files: newFiles,
        activeFile: state.activeFile === oldPath ? newPath : state.activeFile,
      }
    }),

    setProjectName: (name) => set({ projectName: name }),

}))