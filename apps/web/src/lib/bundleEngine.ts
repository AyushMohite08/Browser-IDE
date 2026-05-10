import type { FileEntry } from '../store/fileStore'

export const IDEPACK_VERSION = 1
export const IDEPACK_MIME = 'application/x-idepack'
export const IDEPACK_EXTENSION = '.idepack'

export interface IdePackBundle {
  version: typeof IDEPACK_VERSION
  id: string
  name: string
  createdAt: string
  updatedAt: string
  files: Record<string, {
    content: string,
    language: string
  }>
}

// ── Compress ──────────────────────────────────────────────────────────────────

export async function compress(data: string): Promise<Uint8Array> {
  const stream = new CompressionStream('gzip')
  const writer = stream.writable.getWriter()
  const encoded = new TextEncoder().encode(data)
  writer.write(encoded.buffer as ArrayBuffer)
  writer.close()

  const chunks: Uint8Array[] = []
  const reader = stream.readable.getReader()
  while(true) {
    const { done, value } = await reader.read()
    if(done) break
    chunks.push(value)
  }

  const total = chunks.reduce((acc, c) => acc + c.length, 0)
  const result = new Uint8Array(total)
  let offset = 0
  for(const chunk of chunks) {
    result.set(chunk, offset) 
    offset += chunk.length
  }
  return result
}

// ── Decompress ────────────────────────────────────────────────────────────────

export async function decompress(data: Uint8Array): Promise<string> {
  const stream = new DecompressionStream('gzip')
  const writer = stream.writable.getWriter()
  writer.write(data.buffer as ArrayBuffer)
  writer.close()

  const chunks: Uint8Array[] = []
  const reader = stream.readable.getReader()
  while(true) {
    const { done, value } = await reader.read()
    if(done) break
    chunks.push(value)
  }

  const total = chunks.reduce((acc, c) => acc + c.length, 0)
  const result = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.length
  }
  return new TextDecoder().decode(result)
}

// ── Pack ──────────────────────────────────────────────────────────────────────

export async function packProject(
  projectId: string,
  projectName: string,
  files: Record<string, FileEntry>,
  existingCreatedAt?: string
): Promise<Uint8Array> {
  
  const bundle: IdePackBundle = {
    version: IDEPACK_VERSION,
    id: projectId,
    name: projectName,
    createdAt: existingCreatedAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    files: Object.fromEntries(
      Object.entries(files).map(([path, entry]) => [
        path,
        { content: entry.content, language: entry.language }
      ])
    ),
  }

  const json = JSON.stringify(bundle)
  return compress(json)
}

// ── Unpack ────────────────────────────────────────────────────────────────────

export async function unpackProject(data: Uint8Array): Promise<IdePackBundle> {
  const json = await decompress(data)
  const bundle = JSON.parse(json) as IdePackBundle

  if(bundle.version !== IDEPACK_VERSION) {
    throw new Error(`Unsupported .idepack bundle version: ${bundle.version}`)
  }
  if(!bundle.id || !bundle.files) {
    throw new Error('Invalid .idepack bundle file - missing required fields')
  }

  return bundle
}

// ── Helpers ───────────────────────────────────────────────────────────────────

export function bundleToFileEntries(
  bundle: IdePackBundle
): Record<string, FileEntry> {

  return Object.fromEntries(
    Object.entries(bundle.files).map(([path, f]) => [
      path,
      { path, content: f.content, language: f.language }
    ])
  )
}

export function getSizeDescription(bytes: number): string {
  if(bytes < 1024) return `${bytes} B`
  if(bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
