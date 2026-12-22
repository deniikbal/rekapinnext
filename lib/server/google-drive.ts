const GOOGLE_DRIVE_CLIENT_ID = process.env.GOOGLE_DRIVE_CLIENT_ID ?? ""
const GOOGLE_DRIVE_CLIENT_SECRET = process.env.GOOGLE_DRIVE_CLIENT_SECRET ?? ""
const GOOGLE_DRIVE_REFRESH_TOKEN = process.env.GOOGLE_DRIVE_REFRESH_TOKEN ?? ""
const GOOGLE_DRIVE_FOLDER_ID = process.env.GOOGLE_DRIVE_FOLDER_ID ?? ""

async function getAccessToken(): Promise<string> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: GOOGLE_DRIVE_CLIENT_ID,
      client_secret: GOOGLE_DRIVE_CLIENT_SECRET,
      refresh_token: GOOGLE_DRIVE_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  })

  if (!response.ok) {
    const body = await response.text()
    throw new Error(`Gagal mendapatkan access token: ${body}`)
  }

  const data = (await response.json()) as { access_token: string }
  return data.access_token
}

export type DriveUploadOptions = {
  /** Folder tujuan; default dari env GOOGLE_DRIVE_FOLDER_ID. */
  folderId?: string
  /** true (default) = file bisa diakses siapa pun yang punya link. */
  share?: boolean
}

export async function uploadToDrive(
  pdfBuffer: Buffer,
  fileName: string,
  mimeType = "application/pdf",
  options: DriveUploadOptions = {}
): Promise<{ fileId: string; webViewLink: string }> {
  const accessToken = await getAccessToken()

  const boundary = "-------" + Math.random().toString(36).slice(2)
  const parentFolder = options.folderId ?? GOOGLE_DRIVE_FOLDER_ID
  const metadata = JSON.stringify({
    name: fileName,
    parents: parentFolder ? [parentFolder] : [],
  })

  const bodyParts = [
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}`,
    `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
  ]

  const bodyBuffer = Buffer.concat([
    Buffer.from(bodyParts[0], "utf-8"),
    Buffer.from("\r\n", "utf-8"),
    Buffer.from(bodyParts[1], "utf-8"),
    pdfBuffer,
    Buffer.from(`\r\n--${boundary}--`, "utf-8"),
  ])

  const response = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": String(bodyBuffer.length),
      },
      body: bodyBuffer,
    }
  )

  if (!response.ok) {
    const body = await response.text()
    throw new Error(`Gagal upload ke Google Drive: ${body}`)
  }

  const data = (await response.json()) as { id: string }
  const fileId = data.id

  if (options.share !== false) {
    const permResponse = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}/permissions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role: "reader",
          type: "anyone",
        }),
      }
    )

    if (!permResponse.ok) {
      const body = await permResponse.text()
      console.error("Gagal set permission publik:", body)
    }
  }

  return {
    fileId,
    webViewLink: `https://drive.google.com/file/d/${fileId}/view`,
  }
}

/**
 * Cari folder Drive berdasarkan nama di dalam `parentId`.
 * Kalau belum ada, folder dibuat otomatis.
 */
export async function getOrCreateFolder(
  name: string,
  parentId?: string
): Promise<string> {
  const accessToken = await getAccessToken()
  const parent = parentId ?? GOOGLE_DRIVE_FOLDER_ID

  const query = [
    "mimeType = 'application/vnd.google-apps.folder'",
    "trashed = false",
    `name = '${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`,
    parent ? `'${parent}' in parents` : null,
  ]
    .filter(Boolean)
    .join(" and ")

  const searchResponse = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      query
    )}&fields=files(id,name)&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )

  if (!searchResponse.ok) {
    const body = await searchResponse.text()
    throw new Error(`Gagal mencari folder Google Drive: ${body}`)
  }

  const searchData = (await searchResponse.json()) as {
    files?: Array<{ id: string }>
  }
  const existing = searchData.files?.[0]?.id
  if (existing) return existing

  const createResponse = await fetch(
    "https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        mimeType: "application/vnd.google-apps.folder",
        parents: parent ? [parent] : [],
      }),
    }
  )

  if (!createResponse.ok) {
    const body = await createResponse.text()
    throw new Error(`Gagal membuat folder Google Drive: ${body}`)
  }

  const created = (await createResponse.json()) as { id: string }
  return created.id
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")
}

/** Cari id file berdasarkan nama persis di dalam sebuah folder. */
export async function findFileInFolder(
  folderId: string,
  name: string
): Promise<string | null> {
  const accessToken = await getAccessToken()

  const query = [
    `'${folderId}' in parents`,
    "trashed = false",
    `name = '${escapeDriveQueryValue(name)}'`,
  ].join(" and ")

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      query
    )}&fields=files(id,name)&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )

  if (!response.ok) {
    const body = await response.text()
    throw new Error(`Gagal mencari file di Google Drive: ${body}`)
  }

  const data = (await response.json()) as { files?: Array<{ id: string }> }
  return data.files?.[0]?.id ?? null
}

/** Timpa isi file yang sudah ada (dipakai untuk unggahan ulang nama yang sama). */
export async function replaceDriveFileContent(
  fileId: string,
  buffer: Buffer,
  mimeType: string
): Promise<void> {
  const accessToken = await getAccessToken()
  const body = new Uint8Array(buffer)

  const response = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media&supportsAllDrives=true`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": mimeType,
        "Content-Length": String(body.byteLength),
      },
      body,
    }
  )

  if (!response.ok) {
    const body = await response.text()
    throw new Error(`Gagal memperbarui file Google Drive: ${body}`)
  }
}

/** Ambil isi file Drive (dipakai untuk streaming lewat server). */
export async function getDriveFileContent(fileId: string): Promise<{
  body: ReadableStream<Uint8Array> | null
  mimeType: string
  size: number | null
}> {
  const accessToken = await getAccessToken()

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )

  if (!response.ok) {
    const body = await response.text()
    throw new Error(`Gagal mengambil file dari Google Drive: ${body}`)
  }

  const length = response.headers.get("content-length")
  return {
    body: response.body,
    mimeType: response.headers.get("content-type") ?? "application/octet-stream",
    size: length ? Number(length) : null,
  }
}

export async function getDriveDownloadUrl(fileId: string): Promise<string> {
  return `https://drive.google.com/uc?export=download&id=${fileId}`
}

export async function deleteFromDrive(fileId: string): Promise<void> {
  const accessToken = await getAccessToken()

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  )

  if (!response.ok && response.status !== 404) {
    const body = await response.text()
    throw new Error(`Gagal menghapus file dari Google Drive: ${body}`)
  }
}
