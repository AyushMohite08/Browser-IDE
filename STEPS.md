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

