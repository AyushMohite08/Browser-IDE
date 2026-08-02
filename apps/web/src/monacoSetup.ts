/**
 * Monaco Editor worker setup for Vite production builds.
 *
 * vite-plugin-monaco-editor is incompatible with Vite 8 (rolldown bundler).
 * This file uses Vite's native `?worker` import syntax instead, which works
 * correctly with both Vite dev server and the rolldown production bundler.
 *
 * Must be imported BEFORE any @monaco-editor/react or monaco-editor usage.
 */
import { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor'
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker'
import cssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker'
import htmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker'
import tsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker'

self.MonacoEnvironment = {
  getWorker(_, label) {
    if (label === 'json') return new jsonWorker()
    if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker()
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker()
    if (label === 'typescript' || label === 'javascript') return new tsWorker()
    return new editorWorker()
  },
}

// Tell @monaco-editor/react to use the locally bundled Monaco
// instead of fetching it from the CDN at runtime
loader.config({ monaco })
