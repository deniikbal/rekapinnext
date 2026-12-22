import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { getCurrentActor, writeActivityLog } from "@/lib/server/activity-log"
import { getDriveFileContent } from "@/lib/server/google-drive"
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

// Kategori yang sama dengan unggahan publik: satu berkas per siswa,
// unggahan ulang memperbarui baris yang sama.
const KATEGORI_PORTAL = "unggahan_siswa"

async function loadStudent(studentId: number) {
  const result = await pool.query(
    `SELECT s.id, s.name, COALESCE(c.name, '') AS classroom_name
     FROM students s
     LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
     WHERE s.id = $1 AND s.deleted_at IS NULL
       AND (s.status = 'aktif' OR s.status IS NULL)`,
    [studentId]
  )
  return result.rows[0] as
    | { id: number; name: string; classroom_name: string }
    | undefined
}

/**
 * GET /api/student-portal/berkas?student_id=N
 *   -> daftar berkas milik siswa tersebut.
 * GET /api/student-portal/berkas?student_id=N&file_id=X
 *   -> stream satu berkas miliknya dari Drive (verifikasi kepemilikan).
 */
export async function GET(request: NextRequest) {
  try {
    await ensureStudentFilesTable()

    const params = request.nextUrl.searchParams
    const studentId = Number(params.get("student_id") ?? "")
    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json({ error: "student_id wajib diisi" }, { status: 400 })
    }

    const student = await loadStudent(studentId)
    if (!student) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }

    const fileId = Number(params.get("file_id") ?? "")
    if (fileId && !Number.isNaN(fileId)) {
      const result = await pool.query(
        `SELECT drive_file_id, drive_file_name, mime_type
         FROM student_files
         WHERE id = $1 AND student_id = $2 AND deleted_at IS NULL`,
        [fileId, studentId]
      )
      if (!result.rowCount) {
        return NextResponse.json(
          { error: "Berkas tidak ditemukan" },
          { status: 404 }
        )
      }
      const row = result.rows[0] as {
        drive_file_id: string
        drive_file_name: string
        mime_type: string
      }

      const driveFile = await getDriveFileContent(row.drive_file_id)
      if (!driveFile.body) {
        return NextResponse.json({ error: "Isi berkas kosong" }, { status: 502 })
      }

      const safeName = (row.drive_file_name || "berkas")
        .replace(/[^\w .\-()]/g, "_")
        .slice(0, 120)
      // download=1 -> paksa unduh (dipakai fallback modal di WebView APK).
      const disposition =
        params.get("download") === "1" ? "attachment" : "inline"

      return new NextResponse(driveFile.body, {
        headers: {
          "Content-Type": row.mime_type || driveFile.mimeType,
          "Content-Disposition": `${disposition}; filename="${safeName}"`,
          "Cache-Control": "private, max-age=0, must-revalidate",
        },
      })
    }

    const items = await pool.query(
      `SELECT id, category, title, drive_file_name, mime_type, size_bytes,
              uploaded_by_name, created_at, updated_at
       FROM student_files
       WHERE student_id = $1 AND deleted_at IS NULL
       ORDER BY COALESCE(updated_at, created_at) DESC`,
      [studentId]
    )

    return NextResponse.json({
      student: {
        name: student.name,
        classroom_name: student.classroom_name || "-",
      },
      items: items.rows,
    })
  } catch (error) {
    console.error("GET /api/student-portal/berkas", error)
    return NextResponse.json({ error: "Gagal memuat berkas" }, { status: 500 })
  }
}

/**
 * POST /api/student-portal/berkas (multipart: student_id, file)
 * Unggah PDF maksimal 2 MB dari portal siswa — nama file di Drive = nama
 * siswa, disimpan di folder kelasnya, unggahan ulang mengganti isi berkas.
 */
export async function POST(request: NextRequest) {
  try {
    await ensureStudentFilesTable()

    const form = await request.formData()
    const studentId = Number(form.get("student_id") ?? "")
    const file = form.get("file")

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json({ error: "student_id wajib diisi" }, { status: 400 })
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Pilih berkas PDF terlebih dahulu" },
        { status: 400 }
      )
    }
    if (file.size > BERKAS_PUBLIK_MAX_SIZE) {
      return NextResponse.json(
        { error: `Ukuran berkas maksimal ${BERKAS_PUBLIK_MAX_LABEL}` },
        { status: 400 }
      )
    }
    if (file.type && file.type !== BERKAS_PUBLIK_MIME) {
      return NextResponse.json(
        { error: "Berkas harus berformat PDF" },
        { status: 400 }
      )
    }

    const student = await loadStudent(studentId)
    if (!student) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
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
      console.error("POST /api/student-portal/berkas drive error", driveError)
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

    const existing = await pool.query(
      `SELECT id FROM student_files
       WHERE student_id = $1 AND category = $2 AND deleted_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [student.id, KATEGORI_PORTAL]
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
            KATEGORI_PORTAL,
            student.name,
            uploaded.fileId,
            uploaded.fileName,
            BERKAS_PUBLIK_MIME,
            file.size,
            "Unggahan Portal Siswa",
          ]
        )

    const actor = await getCurrentActor(pool, request)
    void writeActivityLog({
      pool,
      request,
      action: existing.rowCount ? "update" : "create",
      entity: "student_file",
      entityId: savedRow.rows[0]?.id,
      description: `Unggah berkas portal (${classroomName}) untuk siswa ${student.name}`,
      metadata: {
        actor: actor.id ? actor.name : "portal siswa",
        fileName: uploaded.fileName,
        replaced: uploaded.replaced,
      },
    })

    return NextResponse.json({
      ok: true,
      file_name: uploaded.fileName,
      replaced: uploaded.replaced,
    })
  } catch (error) {
    console.error("POST /api/student-portal/berkas", error)
    return NextResponse.json(
      { error: "Gagal mengunggah berkas" },
      { status: 500 }
    )
  }
}
