import { packProject, unpackProject, type IdePackBundle } from '../lib/bundleEngine'
import type { FileEntry } from '../store/fileStore'

const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files'
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files'

/**
 * Custom error class to capture HTTP status codes from Google Drive API responses.
 */
export class DriveApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'DriveApiError'
    // Restore prototype chain
    Object.setPrototypeOf(this, DriveApiError.prototype)
  }
}

/**
 * Searches for a project bundle in Google Drive's appDataFolder by its projectId.
 * Project files are named `${projectId}.idepack`.
 */
export async function findProjectFile(token: string, projectId: string): Promise<string | null> {
  const q = `name = '${projectId}.idepack' and trashed = false`
  const params = new URLSearchParams({
    spaces: 'appDataFolder',
    q,
    fields: 'files(id, name)',
  })

  const url = `${DRIVE_FILES_URL}?${params.toString()}`
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new DriveApiError(response.status, `Failed to query Google Drive: ${response.status} - ${errorText}`)
  }

  const data = await response.json()
  const files = data.files || []
  return files.length > 0 ? files[0].id : null
}

/**
 * Uploads a project (serialized as a packed .idepack bundle) to Google Drive.
 * If fileId is provided, performs a content PATCH update.
 * If fileId is null, performs a multipart POST create.
 */
export async function uploadProjectToDrive(
  token: string,
  projectId: string,
  projectName: string,
  files: Record<string, FileEntry>,
  fileId: string | null
): Promise<string> {
  // Compress and package the project files
  const packedData = await packProject(projectId, projectName, files)

  // WebContainer works with SharedArrayBuffers under COOP/COEP headers,
  // but standard DOM typings for BodyInit/BlobPart only accept standard ArrayBuffers.
  // We copy the data into a standard Uint8Array to prevent compilation and runtime issues.
  const standardData = new Uint8Array(packedData.byteLength)
  standardData.set(packedData)

  if (fileId) {
    // ── Update Content (PATCH) ──
    const url = `${DRIVE_UPLOAD_URL}/${fileId}?uploadType=media`
    const response = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/x-idepack',
      },
      body: standardData,
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new DriveApiError(response.status, `Failed to update project file: ${response.status} - ${errorText}`)
    }

    // Also update metadata (the description holds the readable project name)
    const metaUrl = `${DRIVE_FILES_URL}/${fileId}`
    const metaResponse = await fetch(metaUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        description: projectName,
      }),
    })

    if (!metaResponse.ok) {
      const errorText = await metaResponse.text()
      throw new DriveApiError(metaResponse.status, `Failed to update project metadata: ${metaResponse.status} - ${errorText}`)
    }

    return fileId
  } else {
    // ── Create New (POST Multipart) ──
    const boundary = 'ide_drive_sync_boundary'
    const metadata = {
      name: `${projectId}.idepack`,
      description: projectName,
      parents: ['appDataFolder'],
    }

    const delimiter = `\r\n--${boundary}\r\n`
    const closeDelimiter = `\r\n--${boundary}--`

    const metadataPart =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      '\r\n'

    const mediaPartHeader =
      delimiter +
      'Content-Type: application/x-idepack\r\n\r\n'

    // Construct multipart body using a Blob
    const multipartBody = new Blob(
      [
        metadataPart,
        mediaPartHeader,
        standardData,
        closeDelimiter,
      ],
      { type: `multipart/related; boundary=${boundary}` }
    )

    const url = `${DRIVE_UPLOAD_URL}?uploadType=multipart`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new DriveApiError(response.status, `Failed to create project file: ${response.status} - ${errorText}`)
    }

    const data = await response.json()
    return data.id
  }
}

/**
 * Downloads a project bundle from Google Drive and unpacks it.
 */
export async function downloadProjectFromDrive(token: string, fileId: string): Promise<IdePackBundle> {
  const url = `${DRIVE_FILES_URL}/${fileId}?alt=media`
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new DriveApiError(response.status, `Failed to download file from Drive: ${response.status} - ${errorText}`)
  }

  const arrayBuffer = await response.arrayBuffer()
  const data = new Uint8Array(arrayBuffer)
  return unpackProject(data)
}

/**
 * Lists all project files (.idepack) stored in the app's private appDataFolder.
 */
export interface DriveProjectInfo {
  fileId: string
  projectId: string
  projectName: string
  modifiedTime: string
}

export async function listProjectsInDrive(token: string): Promise<DriveProjectInfo[]> {
  const params = new URLSearchParams({
    spaces: 'appDataFolder',
    q: "name contains '.idepack' and trashed = false",
    fields: 'files(id, name, description, modifiedTime)',
    orderBy: 'modifiedTime desc',
  })

  const url = `${DRIVE_FILES_URL}?${params.toString()}`
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new DriveApiError(response.status, `Failed to list projects from Drive: ${response.status} - ${errorText}`)
  }

  const data = await response.json()
  const files = data.files || []

  // Strict client-side check to ensure files actually end with '.idepack'
  const filteredFiles = files.filter((file: any) =>
    file.name.toLowerCase().endsWith('.idepack')
  )

  return filteredFiles.map((file: any) => {
    // Extract real project ID from name e.g. "uuid.idepack" -> "uuid"
    const projectId = file.name.replace('.idepack', '')
    return {
      fileId: file.id,
      projectId,
      projectName: file.description || 'Unnamed Sync Project',
      modifiedTime: file.modifiedTime,
    }
  })
}
