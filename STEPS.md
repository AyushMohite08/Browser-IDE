checked versions of node, npm, and git
created an api key from **webcontainers**

created a turborepo monorepo using:
```
npx create-turbo@latest <app_name>
# for now we would run
npx create-turbo@latest browser-ide
```

inside the browser-ide, the turborepo template creates two demo apps called 'web' and 'docs', delete them and create our own app called 'web'.
```
brower-ide> npm create vite@latest apps/web -- --template react-ts
(this creates an app => React + Typescript)
```

then create yet another app sandbox iframe as 'preview'
```
npm create vite@latest apps/preview -- --template vanilla-ts
(this creates an app => Vanilla + Typescript)
```

go to the project root that is inside the browser-ide folder and run
```
npm install
npx turbo run dev --filter=web
```

Set COOP/COEP headers
Critical security headers. WebContainer will not boot without them.
WebContainer runs Node.js using a browser feature called SharedArrayBuffer. For security reasons, browsers only allow SharedArrayBuffer when the page has two specific HTTP headers: Cross-Origin-Opener-Policy and Cross-Origin-Embedder-Policy. We need to add these to our Vite dev server config right now — before we even install WebContainer — so it is never a mystery later.
Open the file at apps/web/vite.config.ts, in its defineConfig add the below:
```
  server: { 
    headers: { // Required for WebContainer (SharedArrayBuffer)       
      'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 
    }, 
  },
```
now Verify the headers are active — open browser DevTools (F12) → Network tab → click the localhost request → check Response Headers for:
`cross-origin-opener-policy: same-origin`
`cross-origin-embedder-policy: require-corp`

Now we install the monaco editor in apps/web
```
cd apps/web
npm install @monaco-editor/react monaco-editor
npm install --save-dev esbuild
npm install --save-dev vite-plugin-monaco-editor
cd ../..
```

open apps/web/vite.config.ts and add these lines:
```
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import monacoEditorPlugin from 'vite-plugin-monaco-editor'  // this line was added

export default defineConfig({
  plugins: [
    react(),
    (monacoEditorPlugin as any).default({      // this plugin was added
      languageWorkers: [
        'editorWorkerService',
        'typescript',
        'json',
        'css',
        'html',
      ],
    }),
  ],
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
})
```
The `(monacoEditorPlugin as any).default()` wrapper is intentional — it works around a CommonJS/ESM mismatch in this plugin. Don't simplify it or it will break.

Add a basic styling in apps/web/src/index.css replacing the old one completely

Delete the App.css file located at apps/web/src/App.css

Create a new file apps/web/src/components/Editor/Editor.tsx
In this file we setup a boilerplate for React app just to make user understand that he can work on react projects in our web ide. Also we create an Editor component as a wrapper on MonacoEditor so that we can drop the configured component anywhere in the split-pane layout

imported the Editor component in the App component and tested the basic monaco editor having all its keyboard shortcuts and Intellisense working perfectly

now we install the tailwind css in the apps/web so that we rebuild the app into a real IDE layout
```
cd apps/web
npm install -D tailwindcss @tailwindcss/vite
cd ../..
```

Added tailwindcss config in apps/web/vite.config.ts and apps/web/src/index.css
Added some styling to make it look similar to vscode styling, keeping simplicity in design

```
cd apps/web
npm install zustand
cd ../..
```
Then for file system, we used Zustand as a fileStore that holds all the files in memory, clicking a file in the sidebar actually switches what the editor shows, also we can edit them and the changes remain. We made it behave like VFS (Virtual File System).

```
cd apps/web
npm install @webcontainer/api
cd ../..
```
Now the IDE edits files in memory but can't run them. We used WebContainer to boot a real Node.js environment inside the browser tab. 
Created a webcontainer service, which follows singleton — one instance for the entire session, it also prevents booting twice.
Created a terminalStore using Zustand to store terminal output lines so we can display them
Created a useWebContainer hook, that boots the WebContainer once when the app loads and streams output into the terminal store
Finally created the Terminal component and used in the App.tsx 
Here, we later added a useRef which helped avoid the double printing of lines by addLine function in terminal area due to StrictMode of React.

