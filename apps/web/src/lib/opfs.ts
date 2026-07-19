import type { FileEntry } from '../store/fileStore'

/** Root folder inside OPFS where all projects live */
const PROJECTS_DIR = 'projects'

// ─── Directory access ─────────────────────────────────────────────────────────

/**
 * Returns the OPFS directory handle for a given project.
 * Creates `projects/{projectId}/` if it does not yet exist.
 */
export async function getProjectDir(
  projectId: string
): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory()
  const projectsDir = await root.getDirectoryHandle(PROJECTS_DIR, { create: true })
  return projectsDir.getDirectoryHandle(projectId, { create: true })
}

// ─── Meta ─────────────────────────────────────────────────────────────────────

/**
 * Writes `meta.json` into the project directory.
 * Stores projectId and projectName for restoration on next load.
 */
export async function writeOpfsMeta(
  projectDir: FileSystemDirectoryHandle,
  meta: { projectId: string; projectName: string }
): Promise<void> {
  const fh = await projectDir.getFileHandle('meta.json', { create: true })
  const writable = await fh.createWritable({ keepExistingData: false })
  await writable.write(JSON.stringify(meta))
  await writable.close()
}

/**
 * Reads `meta.json` from the project directory.
 * Returns null if the file does not exist (first-ever open).
 */
export async function readOpfsMeta(
  projectDir: FileSystemDirectoryHandle
): Promise<{ projectId: string; projectName: string } | null> {
  try {
    const fh = await projectDir.getFileHandle('meta.json')
    const file = await fh.getFile()
    return JSON.parse(await file.text())
  } catch {
    return null
  }
}

// ─── Individual file operations ───────────────────────────────────────────────

/**
 * Writes a single source file to OPFS, creating intermediate directories
 * as needed. `path` is relative to the project root (e.g. 'src/App.tsx').
 */
export async function writeOpfsFile(
  projectDir: FileSystemDirectoryHandle,
  path: string,
  content: string
): Promise<void> {
  const parts = path.split('/')
  let dir = projectDir
  // Navigate / create all intermediate directories
  for (let i = 0; i < parts.length - 1; i++) {
    dir = await dir.getDirectoryHandle(parts[i], { create: true })
  }
  const fh = await dir.getFileHandle(parts[parts.length - 1], { create: true })
  const writable = await fh.createWritable({ keepExistingData: false })
  await writable.write(content)
  await writable.close()
}

/**
 * Deletes a single source file from OPFS.
 * Silently ignores missing files or intermediate directories.
 */
export async function deleteOpfsFile(
  projectDir: FileSystemDirectoryHandle,
  path: string
): Promise<void> {
  const parts = path.split('/')
  let dir = projectDir
  try {
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(parts[i])
    }
    await dir.removeEntry(parts[parts.length - 1])
  } catch {
    // File or intermediate directory does not exist — nothing to delete
  }
}

// ─── Bulk operations ──────────────────────────────────────────────────────────

/**
 * Recursively reads all source files under `dir`, returning a flat map of
 * relative path → raw text content. Skips `meta.json`.
 */
export async function readAllOpfsFiles(
  dir: FileSystemDirectoryHandle,
  prefix = ''
): Promise<Record<string, string>> {
  const result: Record<string, string> = {}
  for await (const [name, handle] of dir.entries()) {
    if (name === 'meta.json') continue
    const path = prefix ? `${prefix}/${name}` : name
    if (handle.kind === 'directory') {
      const sub = await readAllOpfsFiles(handle as FileSystemDirectoryHandle, path)
      Object.assign(result, sub)
    } else {
      const file = await (handle as FileSystemFileHandle).getFile()
      result[path] = await file.text()
    }
  }
  return result
}

/**
 * Writes every FileEntry in `files` to OPFS. Used for bulk replacements
 * (Drive sync load, .idepack import). Does NOT clear existing files first —
 * callers that need a clean slate should call `clearProjectDir` first.
 */
export async function writeAllOpfsFiles(
  projectDir: FileSystemDirectoryHandle,
  files: Record<string, FileEntry>
): Promise<void> {
  await Promise.all(
    Object.entries(files).map(([path, entry]) =>
      writeOpfsFile(projectDir, path, entry.content)
    )
  )
}

// ─── Project lifecycle ────────────────────────────────────────────────────────

/**
 * Deletes the entire project directory from OPFS recursively.
 * Used by the Reset button to start completely fresh.
 */
export async function clearProjectDir(projectId: string): Promise<void> {
  try {
    const root = await navigator.storage.getDirectory()
    const projectsDir = await root.getDirectoryHandle(PROJECTS_DIR)
    await projectsDir.removeEntry(projectId, { recursive: true })
  } catch {
    // Directory does not exist — nothing to clear
  }
}
