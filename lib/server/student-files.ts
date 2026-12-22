import { pool } from "@/lib/server/db"
import {
  findFileInFolder,
  getOrCreateFolder,
  replaceDriveFileContent,
  uploadToDrive,
} from "@/lib/server/google-drive"

/** Root folder di Google Drive tempat semua berkas siswa disimpan. */
const BERKAS_ROOT_FOLDER = "Berkas Siswa"

let ensurePromise: Promise<void> | null = null

export function ensureStudentFilesTable(): Promise<void> {
  ensurePromise ??= (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS student_files (
        id BIGSERIAL PRIMARY KEY,
        student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        category VARCHAR(40) NOT NULL DEFAULT 'lainnya',
        title TEXT NOT NULL DEFAULT '',
        drive_file_id TEXT NOT NULL,
        drive_file_name TEXT NOT NULL DEFAULT '',
        mime_type TEXT NOT NULL DEFAULT '',
        size_bytes BIGINT NOT NULL DEFAULT 0,
        uploaded_by_id TEXT NULL,
        uploaded_by_name TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_student_files_student_id
      ON student_files (student_id, created_at DESC)
    `)
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_student_files_deleted_at
      ON student_files (deleted_at)
    `)
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_student_files_drive_file_id
      ON student_files (drive_file_id)
    `)
  })().catch((err) => {
    // Biarkan percobaan berikutnya mengulang kalau gagal.
    ensurePromise = null
    throw err
  })

  return ensurePromise
}

// Cache id folder per proses supaya tidak bolak-balik mencari ke Drive.
const folderCache = new Map<string, string>()

function sanitizeFolderName(value: string): string {
  return value
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90)
}

/** true kalau guru dengan NIP tsb adalah wali kelas dari classroomId tsb. */
export async function isWaliKelas(
  classroomId: number,
  nip: string | null | undefined
): Promise<boolean> {
  if (!nip?.trim()) return false
  const result = await pool.query(
    `SELECT 1
     FROM classrooms c
     JOIN teachers t ON t.id = c.teacher_id AND t.deleted_at IS NULL
     WHERE c.id = $1 AND c.deleted_at IS NULL AND t.nip = $2
     LIMIT 1`,
    [classroomId, nip.trim()]
  )
  return (result.rowCount ?? 0) > 0
}

export type StudentFolderKey = {
  id: number
  name: string
  nis?: string | null
}

/** Folder per siswa: "Berkas Siswa / {NIS} - {Nama}". */
export async function resolveStudentFolder(
  student: StudentFolderKey
): Promise<string> {
  let rootId = folderCache.get("__root__")
  if (!rootId) {
    rootId = await getOrCreateFolder(BERKAS_ROOT_FOLDER)
    folderCache.set("__root__", rootId)
  }

  const key = `student:${student.id}`
  let folderId = folderCache.get(key)
  if (!folderId) {
    const identifier = student.nis?.trim() || String(student.id)
    const folderName = sanitizeFolderName(
      `${identifier} - ${student.name}`
    )
    folderId = await getOrCreateFolder(folderName, rootId)
    folderCache.set(key, folderId)
  }

  return folderId
}

/** Folder per kelas untuk unggahan publik: "Berkas Siswa / {Nama Kelas}". */
export async function resolveClassFolder(className: string): Promise<string> {
  let rootId = folderCache.get("__root__")
  if (!rootId) {
    rootId = await getOrCreateFolder(BERKAS_ROOT_FOLDER)
    folderCache.set("__root__", rootId)
  }

  const key = `class:${className.toLowerCase()}`
  let folderId = folderCache.get(key)
  if (!folderId) {
    folderId = await getOrCreateFolder(sanitizeFolderName(className), rootId)
    folderCache.set(key, folderId)
  }

  return folderId
}

/**
 * Unggahan publik (tanpa login): PDF disimpan di folder kelas
 * dengan nama file = nama lengkap siswa.
 * Kalau file bernama sama sudah ada, isinya ditimpa (tidak menumpuk duplikat).
 */
export async function uploadStudentPdfByClass(params: {
  studentName: string
  className: string
  buffer: Buffer
}): Promise<{ fileId: string; fileName: string; replaced: boolean }> {
  const { studentName, className, buffer } = params
  const folderId = await resolveClassFolder(className)
  const fileName = `${sanitizeFolderName(studentName)}.pdf`

  const existingFileId = await findFileInFolder(folderId, fileName)
  if (existingFileId) {
    await replaceDriveFileContent(existingFileId, buffer, "application/pdf")
    return { fileId: existingFileId, fileName, replaced: true }
  }

  const drive = await uploadToDrive(buffer, fileName, "application/pdf", {
    folderId,
    share: false,
  })

  return { fileId: drive.fileId, fileName, replaced: false }
}

function extensionOf(fileName: string, mimeType: string): string {
  const match = /\.([a-z0-9]{1,8})$/i.exec(fileName.trim())
  if (match) return match[1].toLowerCase()
  if (mimeType === "application/pdf") return "pdf"
  if (mimeType === "image/jpeg") return "jpg"
  if (mimeType === "image/png") return "png"
  if (mimeType === "image/webp") return "webp"
  if (mimeType.includes("wordprocessingml")) return "docx"
  if (mimeType === "application/msword") return "doc"
  return "bin"
}

export type UploadStudentFileParams = {
  student: StudentFolderKey
  categoryLabel: string
  originalName: string
  buffer: Buffer
  mimeType: string
}

/** Upload satu berkas siswa ke foldernya di Drive (privat, tanpa share publik). */
export async function uploadStudentFile({
  student,
  categoryLabel,
  originalName,
  buffer,
  mimeType,
}: UploadStudentFileParams): Promise<{
  fileId: string
  fileName: string
  webViewLink: string
}> {
  const folderId = await resolveStudentFolder(student)
  const ext = extensionOf(originalName, mimeType)
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T]/g, "")
    .slice(0, 14)
  const fileName = sanitizeFolderName(
    `${categoryLabel} - ${student.nis?.trim() || student.id} - ${stamp}.${ext}`
  ).replace(/\s/g, "_")

  const drive = await uploadToDrive(buffer, fileName, mimeType, {
    folderId,
    share: false,
  })

  return {
    fileId: drive.fileId,
    fileName,
    webViewLink: drive.webViewLink,
  }
}
