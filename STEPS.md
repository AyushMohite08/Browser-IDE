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

Earlier in the INITIAL_FILES in fileStore we had only App.tsx, main.tsx and index.css, now we added the 
- package.json - to tell the webcontainer what to install, 
- index.html - as Vite required an entry point and 
- vite.config.ts - configuring the user's project

Once the WebContainer finishes installing packages and runs npm run dev, it starts a local web server (usually at http://localhost:5173). However, because this is happening inside a browser tab, localhost doesn't actually exist on the user's real network.
WebContainer handles this by intercepting the localhost server and generating a special, secure proxy URL.
We created a previewStore which basically is Zustand store built to catch that URL and feed it to an `<iframe>` so the user can see their running app.
Then we have the Preview.tsx component which has that `<iframe>` to showcase the website in Preview Sidebar

To understand how this works, we need to separate your Real Computer from the Virtual Computer.
1. The Two "Localhosts"
Right now, you have two completely different "computers" running at the exact same time:
Your Real Machine (The Host): Your actual Mac or Windows PC. It is running your IDE code, and Vite has claimed your real computer's port 5173.
The WebContainer (The Guest): The WebAssembly micro-operating system running inside your Chrome/Firefox tab.
When the WebContainer boots up, it creates a fake, isolated network. It has its own imaginary "localhost" that does not exist outside of that specific browser tab.
So, when the Vite app inside the WebContainer asks for port 5173, the WebContainer says, "Sure! Here is port 5173 on our fake network." It never talks to your real Mac/Windows machine, which is why there is no port collision!
2. The Problem: You can't visit a fake network
Because the WebContainer's localhost:5173 is imaginary and trapped inside your browser's memory, you cannot type localhost:5173 into your URL bar to see it. If you did, your browser would just connect to your real computer's IDE instead.
3. The Solution: The Proxy URL
This is where StackBlitz's infrastructure steps in.
When the WebContainer notices that a server has started on its fake port 5173, it triggers a background process:
It connects to a special Service Worker running in your browser.
It generates a unique, secure, public-looking URL (for example: https://port-5173-randomstring.local.webcontainer.io).
This URL acts as a tunnel.
When you put that weird webcontainer.io URL into your <iframe>, the browser asks the internet for the page. But before the request leaves your computer, the Service Worker intercepts it, pulls it back into your browser tab, and routes it directly to the fake localhost:5173 sitting in the WebContainer's memory.
The "Inception" Summary
**Real Port 5173**: Running your IDE (The outer shell).
Fake Port 5173: Running the user's React code (Trapped inside the WebContainer).
The Proxy URL: The magical tunnel that lets the outer shell securely look inside the inner fake network without them ever colliding.

This logic is handled in the useWebContainer.ts file hook, which earlier used to only spun up the npm server, now also runs the server.
That Preview component is then added to the App.tsx to check the working.

While there was a bit issue with the npm run server output in terminal, that it also printed the "escape sequences" of ANSI in the terminal like the loader spinning, terminal color control, etc. To avoid that unnecessary printing, we used a function that would strip these ANSI escape codes and we put that function in Terminal component, outside the component function so that it is present as more general/global and not created a new initialized everytime.

Then we went on to live updates of FileSync in the WebContainer for live real-time HMR (Hot Module Replacement) of page. For that we wrote yet another hook as useFileSync.ts. This hook has a delay of 300ms (Debouncing). Any changes on the Monaco editor get stored in the Zustand store instantly. This hook watches the zustand store, if any change occurs after 300ms it gets loaded into the webcontainer to the npm server and HMR does its joba and the changes reflect. The 300ms make the things as quick as the user to stop typing and see the changes appeared instantly in the preview panel.
This hook is applied in App.jsx and the website becomes real-time

```
cd apps/web
npm install idb-keyval
cd ../..
```
Right now if you refresh the browser, every file resets back to the starter code. All your edits are gone. That's because the Zustand store lives only in memory.
IndexedDB is a database built into the browser — it survives refreshes, survives closing the tab, survives restarting the browser. Now,
- On every edit - save the entire file store to IndexedDB (debounced)
- On app boot - read from IndexedDB first, and if data exists, load it instead of the hardcoded starter files

So to implement the above two points, we would first update the fileStore.ts to the code from IndexedDB on boot. In that we would use a boolean 'hydrated', the hydrated flag would help to prevent the app from booting the WebContainer before IndexedDB has finished loading.

Then we create a new hook 'useFilePersistence.ts', this hook actually does the thing of fetching the content from IndexedDB and loading that into the Files(Zustand) on the ide. Also it saves the new changes in files(Zustand) to IndexedDB.

In the useWebContainer.ts file, we add that boolean check to start the booting only if the hydrated flag tells its complete and call the useFilePersistence hook from the App.tsx

The file are getting saved even after refresh. Now we added a small feature a New File Button and a Reset button

For implementing that we created a Toolbar.tsx component, here for each new file inserted in, we check its naming and .extensions if proper or not and accordingly add it in our structure. For reset, we first clear the entry of code from IndexedDB completely, call the reset function which replaces all the files present with the INITIAL_FILES defined.
Then we place this component in App.tsx properly.

Also, two notice-able changes were made later:
- We earlier used to write all files every time any file changes in useFileSync including `vite.config.ts`. Vite watches its own config file and does a full server restart whenever it sees it touched. That's why the preview goes down repeatedly, to tackle it we implemented 
a prevFilesRef snapshot, that tracks the last written state — only files whose content actually changed get written. Config files that cause Vite restarts are blocked entirely from keystroke sync.
- a second here or there might miss a quick tab close, and the changes wont be saved in IndexedDB. To avoid the browser fires a `beforeunload` event just before the page closes — we can use it to do a final immediate save in IndexedDB.

