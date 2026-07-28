const GOOGLE_DRIVE_CLIENT_ID =
  process.env.GOOGLE_DRIVE_CLIENT_ID ?? ""
const GOOGLE_DRIVE_CLIENT_SECRET =
  process.env.GOOGLE_DRIVE_CLIENT_SECRET ?? ""
const GOOGLE_DRIVE_REFRESH_TOKEN =
  process.env.GOOGLE_DRIVE_REFRESH_TOKEN ?? ""
const GOOGLE_DRIVE_FOLDER_ID =
  process.env.GOOGLE_DRIVE_FOLDER_ID ?? ""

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

export async function uploadToDrive(
  pdfBuffer: Buffer,
  fileName: string,
  mimeType = "application/pdf"
): Promise<{ fileId: string; webViewLink: string }> {
  const accessToken = await getAccessToken()

  const boundary = "-------" + Math.random().toString(36).slice(2)
  const metadata = JSON.stringify({
    name: fileName,
    parents: GOOGLE_DRIVE_FOLDER_ID ? [GOOGLE_DRIVE_FOLDER_ID] : [],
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

  return {
    fileId,
    webViewLink: `https://drive.google.com/file/d/${fileId}/view`,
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
