import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { getCurrentActor, writeActivityLog } from "@/lib/server/activity-log"
import {
  ensureStudentFilesTable,
  uploadStudentPdfByClass,
} from "@/lib/server/student-files"
import {
  BERKAS_PUBLIK_MAX_LABEL,
  BERKAS_PUBLIK_MAX_SIZE,
  BERKAS_PUBLIK_MIME,
} from "@/lib/berkas-siswa"

export const dynamic = "force-dynamic"

const KATEGORI_PUBLIK = "unggahan_siswa"

// Rate limit sederhana per IP (in-memory, per proses).
const RATE_WINDOW_MS = 10 * 60 * 1000
const RATE_MAX = 6
const hits = new Map<string, number[]>()

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < RATE_WINDOW_MS)
  if (recent.length >= RATE_MAX) {
    hits.set(ip, recent)
    return true
  }
  recent.push(now)
  hits.set(ip, recent)
  return false
}

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")
  return (
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  )
}

/**
 * POST /api/public/berkas
 * Unggah PDF tanpa login. File disimpan ke Google Drive di folder kelas
 * (Berkas Siswa / {Nama Kelas}) dengan nama file = nama lengkap siswa.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = clientIp(request)
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: "Terlalu banyak unggahan. Coba lagi beberapa menit lagi." },
        { status: 429 }
      )
    }

    await ensureStudentFilesTable()

    const form = await request.formData()
    const studentId = Number(form.get("student_id"))
    const file = form.get("file")

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "Pilih nama siswa terlebih dahulu" },
        { status: 400 }
      )
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Berkas PDF wajib dipilih" },
        { status: 400 }
      )
    }

    const isPdfMime = file.type === BERKAS_PUBLIK_MIME
    const isPdfName = /\.pdf$/i.test(file.name)
    if (!isPdfMime && !isPdfName) {
      return NextResponse.json(
        { error: "Berkas harus berupa PDF" },
        { status: 400 }
      )
    }
    if (file.size > BERKAS_PUBLIK_MAX_SIZE) {
      return NextResponse.json(
        { error: `Ukuran berkas maksimal ${BERKAS_PUBLIK_MAX_LABEL}` },
        { status: 400 }
      )
    }

    const studentResult = await pool.query(
      `SELECT s.id, s.name, COALESCE(c.name, '') AS classroom_name
       FROM students s
       LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
       WHERE s.id = $1 AND s.deleted_at IS NULL
         AND (s.status = 'aktif' OR s.status IS NULL)`,
      [studentId]
    )
    if (!studentResult.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }
    const student = studentResult.rows[0] as {
      id: number
      name: string
      classroom_name: string
    }
    const classroomName = student.classroom_name || "Tanpa Kelas"

    const buffer = Buffer.from(await file.arrayBuffer())

    let uploaded
    try {
      uploaded = await uploadStudentPdfByClass({
        studentName: student.name,
        className: classroomName,
        buffer,
      })
    } catch (driveError) {
      console.error("POST /api/public/berkas drive error", driveError)
      return NextResponse.json(
        {
          error:
            driveError instanceof Error
              ? driveError.message
              : "Gagal mengunggah berkas ke Google Drive",
        },
        { status: 502 }
      )
    }

    // Satu berkas per siswa: unggahan ulang memperbarui baris yang sama.
    const existing = await pool.query(
      `SELECT id FROM student_files
       WHERE student_id = $1 AND category = $2 AND deleted_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [student.id, KATEGORI_PUBLIK]
    )

    const savedRow = existing.rowCount
      ? await pool.query(
          `UPDATE student_files
           SET drive_file_id = $1, drive_file_name = $2, title = $3,
               mime_type = $4, size_bytes = $5, updated_at = now()
           WHERE id = $6
           RETURNING id`,
          [
            uploaded.fileId,
            uploaded.fileName,
            student.name,
            BERKAS_PUBLIK_MIME,
            file.size,
            existing.rows[0].id,
          ]
        )
      : await pool.query(
          `INSERT INTO student_files
             (student_id, category, title, drive_file_id, drive_file_name,
              mime_type, size_bytes, uploaded_by_name)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id`,
          [
            student.id,
            KATEGORI_PUBLIK,
            student.name,
            uploaded.fileId,
            uploaded.fileName,
            BERKAS_PUBLIK_MIME,
            file.size,
            "Unggahan Publik",
          ]
        )

    const actor = await getCurrentActor(pool, request)
    void writeActivityLog({
      pool,
      request,
      action: existing.rowCount ? "update" : "create",
      entity: "student_file",
      entityId: savedRow.rows[0]?.id,
      description: `Unggah berkas publik (${classroomName}) untuk siswa ${student.name}`,
      metadata: {
        ip,
        actor: actor.id ? actor.name : "publik",
        fileName: uploaded.fileName,
        replaced: uploaded.replaced,
      },
    })

    return NextResponse.json({
      ok: true,
      student_name: student.name,
      classroom_name: classroomName,
      file_name: uploaded.fileName,
      replaced: uploaded.replaced,
    })
  } catch (error) {
    console.error("POST /api/public/berkas", error)
    return NextResponse.json(
      { error: "Gagal mengunggah berkas" },
      { status: 500 }
    )
  }
}
