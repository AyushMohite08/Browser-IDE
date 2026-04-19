export const FILE_ICON_COLOR: Record<string, string> = {
  typescript: 'text-[#4ec9b0]',
  javascript: 'text-[#cbcb41]',
  css: 'text-[#42a5f5]',
  json: 'text-[#ffd700]',
  html: 'text-[#e06c75]',
  markdown: 'text-[#858585]',
  text: 'text-[#cccccc]',
}

export const SUPPORTED_EXTENSIONS: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  css: 'css',
  json: 'json',
  html: 'html',
  md: 'markdown',
  txt: 'text',
}

export const PROTECTED_FILES = new Set([
  'vite.config.ts',
  'vite.config.js',
  'package.json',
])

export function getFileIconLabel(language: string): string {
  const labels: Record<string, string> = {
    typescript: 'TSX',
    javascript: 'JSX',
    css: 'CSS',
    json: 'JSON',
    html: 'HTM',
    markdown: 'MD',
    text: 'TXT',
  }
  return labels[language] ?? language.slice(0, 3).toUpperCase()
}

export function getLanguageFromPath(filePath: string): string {
  const ext = filePath.split('.').pop() ?? ''
  return SUPPORTED_EXTENSIONS[ext] ?? 'text'
}