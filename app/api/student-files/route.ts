import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { getCurrentActor, writeActivityLog } from "@/lib/server/activity-log"
import { deleteFromDrive } from "@/lib/server/google-drive"
import {
  ensureStudentFilesTable,
  uploadStudentFile,
} from "@/lib/server/student-files"
import {
  BERKAS_ALLOWED_MIME,
  BERKAS_KATEGORI_VALUES,
  BERKAS_MAX_SIZE,
  berkasKategoriLabel,
} from "@/lib/berkas-siswa"

/** Role yang boleh mengelola berkas siswa. */
const ALLOWED_ROLES = new Set(["admin", "kesiswaan", "guru_bk"])

async function requireActor(request: NextRequest) {
  const actor = await getCurrentActor(pool, request)
  const role = actor.role?.toLowerCase() ?? ""
  if (!ALLOWED_ROLES.has(role)) return null
  return actor
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureStudentFilesTable()

    const studentId = Number(
      request.nextUrl.searchParams.get("student_id") ?? ""
    )
    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "student_id wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `SELECT f.id, f.student_id, f.category, f.title, f.drive_file_id,
              f.drive_file_name, f.mime_type, f.size_bytes,
              f.uploaded_by_name, f.created_at,
              s.name AS student_name, s.nis AS student_nis
       FROM student_files f
       JOIN students s ON s.id = f.student_id
       WHERE f.student_id = $1 AND f.deleted_at IS NULL
       ORDER BY f.created_at DESC`,
      [studentId]
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("GET /api/student-files", error)
    return NextResponse.json(
      { error: "Gagal memuat berkas siswa" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor(request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureStudentFilesTable()

    const form = await request.formData()
    const studentId = Number(form.get("student_id"))
    const category = String(form.get("category") ?? "lainnya").trim()
    const title = String(form.get("title") ?? "").trim()
    const file = form.get("file")

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "Siswa wajib dipilih" },
        { status: 400 }
      )
    }
    if (!BERKAS_KATEGORI_VALUES.includes(category)) {
      return NextResponse.json(
        { error: "Jenis berkas tidak dikenal" },
        { status: 400 }
      )
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Berkas wajib dipilih" },
        { status: 400 }
      )
    }
    const mimeType = file.type || "application/octet-stream"
    if (!BERKAS_ALLOWED_MIME.includes(mimeType)) {
      return NextResponse.json(
        { error: "Format berkas harus PDF, JPG, PNG, WebP, DOC, atau DOCX" },
        { status: 400 }
      )
    }
    if (file.size > BERKAS_MAX_SIZE) {
      return NextResponse.json(
        { error: "Ukuran berkas maksimal 10 MB" },
        { status: 400 }
      )
    }

    const studentResult = await pool.query(
      `SELECT id, name, nis FROM students
       WHERE id = $1 AND deleted_at IS NULL`,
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
      nis: string | null
    }

    const categoryLabel = berkasKategoriLabel(category)
    const buffer = Buffer.from(await file.arrayBuffer())

    let drive
    try {
      drive = await uploadStudentFile({
        student,
        categoryLabel,
        originalName: file.name,
        buffer,
        mimeType,
      })
    } catch (driveError) {
      console.error("POST /api/student-files drive error", driveError)
      return NextResponse.json(
        {
          error:
            driveError instanceof Error
              ? driveError.message
              : "Gagal upload ke Google Drive",
        },
        { status: 502 }
      )
    }

    const inserted = await pool.query(
      `INSERT INTO student_files
         (student_id, category, title, drive_file_id, drive_file_name,
          mime_type, size_bytes, uploaded_by_id, uploaded_by_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, student_id, category, title, drive_file_id,
                 drive_file_name, mime_type, size_bytes,
                 uploaded_by_name, created_at`,
      [
        studentId,
        category,
        title || categoryLabel,
        drive.fileId,
        drive.fileName,
        mimeType,
        file.size,
        actor.id,
        actor.name,
      ]
    )

    void writeActivityLog({
      pool,
      request,
      action: "create",
      entity: "student_file",
      entityId: inserted.rows[0]?.id,
      description: `Upload berkas ${categoryLabel} untuk siswa ${student.name}`,
      after: inserted.rows[0],
    })

    return NextResponse.json({
      ...inserted.rows[0],
      web_view_link: drive.webViewLink,
    })
  } catch (error) {
    console.error("POST /api/student-files", error)
    return NextResponse.json(
      { error: "Gagal mengunggah berkas siswa" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const actor = await requireActor(request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureStudentFilesTable()

    const id = Number(request.nextUrl.searchParams.get("id") ?? "")
    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "id wajib diisi" }, { status: 400 })
    }

    const existing = await pool.query(
      `SELECT f.id, f.student_id, f.category, f.drive_file_id, f.drive_file_name,
              s.name AS student_name
       FROM student_files f
       JOIN students s ON s.id = f.student_id
       WHERE f.id = $1 AND f.deleted_at IS NULL`,
      [id]
    )
    if (!existing.rowCount) {
      return NextResponse.json(
        { error: "Berkas tidak ditemukan" },
        { status: 404 }
      )
    }
    const row = existing.rows[0] as {
      id: number
      drive_file_id: string
      drive_file_name: string
      student_name: string
      category: string
    }

    try {
      await deleteFromDrive(row.drive_file_id)
    } catch (driveError) {
      console.error("DELETE /api/student-files drive error", driveError)
      return NextResponse.json(
        { error: "Gagal menghapus berkas dari Google Drive" },
        { status: 502 }
      )
    }

    await pool.query(
      `UPDATE student_files SET deleted_at = now(), updated_at = now()
       WHERE id = $1`,
      [id]
    )

    void writeActivityLog({
      pool,
      request,
      action: "delete",
      entity: "student_file",
      entityId: id,
      description: `Hapus berkas ${berkasKategoriLabel(
        row.category
      )} siswa ${row.student_name}`,
      before: row,
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("DELETE /api/student-files", error)
    return NextResponse.json(
      { error: "Gagal menghapus berkas siswa" },
      { status: 500 }
    )
  }
}
