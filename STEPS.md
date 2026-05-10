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

#### What's done
- Phase 1 — Monaco editor, WebContainer, npm install, Vite dev server, live preview
- Phase 2 — Live HMR sync, IndexedDB persistence, new file, reset, sync fixes

#### Remaining Phases
- Phase 3 — Multi-file TypeScript Intelligence
Register all VFS files as Monaco models simultaneously so IntelliSense works across files. Right now if you create Button.tsx and import it in App.tsx, Monaco shows a red underline. This phase fixes that. Also adds go-to-definition, hover types, and cross-file error checking.
- Phase 4 — xterm.js Real Terminal
Replace the plain div terminal with a proper xterm.js terminal wired into a WebContainer shell. Users can type actual commands — npm install three, ls, cat App.tsx. This is also where you add a "Run" button that restarts the dev server cleanly.
- Phase 5 — Google Drive Cloud Sync
OAuth2 PKCE login, save/open projects from Google Drive, share project via URL. Files survive across devices. No backend needed for this phase.
- Phase 6 — DX Polish
Error overlay (Vite-style red screen on compile errors), multiple editor themes, resizable panels, GitHub Gist import, project templates (React, Three.js, vanilla TS).
- Phase 7 — Backend + Auth
Postgres project storage, user accounts, project history. Required before collaboration.
- Phase 8 — Collaboration
Yjs CRDT multi-user editing, shared cursors, presence indicators.

Right now Monaco only knows about the file currently open in the editor. The TypeScript worker is single-file aware — it has no idea Button.tsx exists when you're editing App.tsx. So import { Button } from './Button' gets a red underline even if the file exists in your sidebar.
The fix: register every file in the VFS as a Monaco model at startup, and keep those models in sync as files are edited or created. The TypeScript worker then sees the entire project and gives you cross-file completions, hover types, and go-to-definition — exactly like VS Code

Monaco has a concept called "models" — each open file is a model with a URI.
A Model is Monaco's internal representation of a physical file. It consists of:
1) A URI (Uniform Resource Identifier): A fake file path like file:///App.tsx.
2) The Content: The actual code.
3) The Language: TypeScript, CSS, etc.
By creating a Model for every single file in your project in the background—even the ones the user isn't currently looking at—Monaco's built-in TypeScript Language Server can scan all of them simultaneously. It creates a virtual project graph, enabling cross-file intelligence.

Right now we create a model lazily when a file is opened in the editor. We need to eagerly create models for every file in the VFS on boot, so the TypeScript worker can see all of them even when they're not the active tab.
useMonacoModels.ts hook is created which is a background worker. Its entire job is to watch your Zustand files store and silently mirror it into Monaco's internal Model system.
In the Editor.tsx, typescript compiler configuration we define baseUrl which does the work of cross-file imports, make no validations false (ie. it would validate now, and show red wiggly lines for errors), By passing 
```
<MonacoEditor
  path={`file:///${activeFile}`}
```
passing the path (the URI), the React wrapper automatically finds the specific background Model created in useMonacoModels and mounts it to the screen.
Finally that hook is imported in App.tsx

Even with multi-file models working, Monaco's TypeScript worker doesn't know what useState, useEffect, or JSX types are — because @types/react isn't installed in the IDE shell itself, only in the WebContainer. We need to fetch those type definitions and register them with Monaco directly.
More Detailed:
**The Concept: The Two node_modules**
Right now, the Web IDE has a slight split personality:
- The Runtime (WebContainer): When it runs npm install, it downloads the actual React JavaScript code into its virtual hard drive. It knows how to run React.
- The Editor (Monaco): Monaco is completely blind to what the WebContainer is doing. If a user types import { useState } from 'react', Monaco will draw a red squiggle under it saying "Cannot find module 'react'".
Even though the user's code will run perfectly in the Preview window, the Editor experience will be terrible because Monaco doesn't know what React is.

To fix this, we need to manually teach Monaco about React. We do this by downloading TypeScript Declaration Files (.d.ts)—files that contain no actual logic, just the "blueprints" (types, interfaces, and function signatures) of a library.
We create hook as useTypeDefinitions.ts and in that a CDN map TYPE_SOURCES where we define a dummy path for node_modules and other things just for the Monaco editor to feel they are really present and its references would be taken from the url along.
There this url references are actually taken out into a const content and put into Monaco Intellisense using a magic Monaco API, 'addExtraLib' (add Extra Library)
```
monaco.languages.typescript.typescriptDefaults.addExtraLib(
  content,
  path
)
```
finally this thing is also added in the App.tsx and called on boot

Then we have added a Global Error Tracking in the below status bar, 
Inside Monaco, "Diagnostics" or "Markers" are the official terms for the red, yellow, and green squiggles you see under your code.
`const disposable = monaco.editor.onDidChangeMarkers(() => {`
This is a global event listener for squiggle changes, inside it the line 
`const allMarkers = monaco.editor.getModelMarkers({})`
gets all the squiggle appeared lines, whatever the color of the squiggles be yellow, red, etc.
```
const errors = allMarkers.filter(
  (m) => m.severity === monaco.MarkerSeverity.Error
)
setErrorCount(errors.length)
```
the above patch filters out specifically the red ones and its count is then stored or set in state. This code is put in a useEffect in App.tsx

A JSX, TSX aware single line comment toggle was added by some custom logic in useEffect in Editor.tsx component for user experience enhancement

Now moving to phase 4, before implementing xterm.js terminal, we would introduce folders in our VFS. 
For the Folder Support implementation,
we made a bit changes in fileStore.ts by updating paths of INITIAL_FILES, changes in logic of useWebContainer.ts when mounting the files in the container and the big update was we created a FileTree component which now handled files and folders, also there were too many constants defined values, we moved them in src/lib/fileUtils.ts
In the FileTree component, tackling one of the most classic computer science problems in UI development: **The Recursive File Tree**
Up until this point, the sidebar of IDE was just a flat list of files. If it had a file at src/components/Button.tsx, it just showed up as exactly that long string. To make the IDE feel like a real editor, it needed folders that can open, close, and nest infinitely.
In the Zustand store, the files were saved as a "Flat Dictionary" because it makes looking up and updating files instant (`O(1)` time complexity). However, user interfaces need "Nested Trees".

the **buildTree** function in FileTree component, is a classic tree-building loop. It takes a path like src/hooks/useToggle.ts and chops it into an array: ['src', 'hooks', 'useToggle.ts']. It walks down the array. If the src folder doesn't exist in our temporary root object, it creates it. It keeps stepping deeper until it hits the very last item (index === parts.length - 1), which it flags as an actual file (__file: true)
what buildTree function created was like:
```
{
  "src": {
    "components": {
      "Button.tsx": { "__file": true, "path": "src/components/Button.tsx" }
    },
    "App.tsx": { "__file": true, "path": "src/App.tsx" }
  },
  "package.json": { "__file": true, "path": "package.json" }
}
```
this is fed into **toNodes** function which is actually present inside the buildTree itself, takes the dictionary of buildTree and converts it into an array of TreeNode objects which React could understand easily. The sort in there does the work of sorting folder and files properly in order and make them properly appear.

other notice-able thing in FileTree component is the indentation math. Everytime for the same depth, same indentation gets provided, giving seemless UI.

Now, the folder thing is mostly working, moving to the terminal. The terminal is a plain div that just appends text lines. It can't accept input, doesn't render colours, and can't run commands. We're replacing it with xterm.js — a full terminal emulator — wired directly into a WebContainer shell process. The user will be able to type npm install three, press enter, and actually install it. ls, cat src/App.tsx, mkdir src/utils — all real commands, all affecting the actual WebContainer filesystem.
```
cd apps/web
npm install @xterm/xterm @xterm/addon-fit @xterm/addon-web-links
cd ../..
```
here,
`@xterm/xterm` — the terminal emulator itself
`@xterm/addon-fit` — makes the terminal resize to fit its container automatically
`@xterm/addon-web-links` — makes URLs in terminal output clickable

xterm.js ships its own stylesheet that must be imported, to add it and use, open apps/web/src/index.css and add this line below tailwind import
```
@import "@xterm/xterm/css/xterm.css";
```
The old `terminalStore.ts` stored plain text lines. The new one just needs to hold a ref to the xterm instance so other parts of the app can write to it.
Then updated the `terminal.tsx` for according to the terminalStore.ts changes

Then we create hook `apps/web/src/hooks/useShell.ts`, this hook spawns a real `/bin/jsh` shell inside WebContainer and pipes it bidirectionally to xterm.js (any commands on xterm terminal are as it is run on webcontainer shell, any output on it is displayed as it is on xterm)

the old hook use `addLine()` to append strings to the array store. Now it should `write()` directly to the xterm terminal in `apps/web/src/hooks/useWebContainer.ts`
as we replaced the terminal with a proper one, this terminal would properly render the output as expected with colors instead of garbage characters.

we call the useShell() hook in the App.tsx and it gets working for various commands like
```
ls
ls src
cat src/App.tsx
touch src/NewFile.tsx
npm install lodash   // -> this command also updates the package.json and the rest changes also seem to occur seemslessly
``` 

There are currently two separate processes running:
1. useWebContainer spawns npm run dev programmatically and pipes its output to the terminal
2. useShell spawns /bin/jsh as a separate interactive shell

**Issue**: when the user runs touch src/NewFile.tsx, mkdir src/utils, or npm install three in the terminal, the WebContainer filesystem changes but the Zustand VFS store doesn't know. The sidebar doesnt show up with changes. 
**Solution**: We need to periodically scan the WebContainer filesystem and reconcile it with the Zustand store. WebContainer doesn't have a native file watcher API exposed to us, so we use ***polling*** — every 2 seconds, read the WC filesystem tree and diff it against the store. For that we create a hook `apps/web/src/hooks/useFileWatcher.ts` and call that hook from the App.tsx
**Note**: we ignore some files and folders like node_modules to avoid the mess and extra handling it brings for the VFS(virtual file system) on the browser.

Then we added the Delete and Rename implementation for the files in the sidebar, earlier was happening only through terminal, now can be handled from sidebar.

Right now projects only live in IndexedDB — one browser, one device. Next we would lets users save projects to their Google Drive and open them from any device, any browser, with zero setup.
For that, We would have a portable project bundle — a single compressed file that represents the entire project state. It can go to:
- A local download (user's machine)
- Google Drive (cloud sync)
- Future: S3, GitHub Gist, any destination
This is the right abstraction. One serializer, multiple transport adapters. Clean separation.

