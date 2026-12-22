import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import {
  ensureStudentFilesTable,
  isWaliKelas,
} from "@/lib/server/student-files"

export const dynamic = "force-dynamic"

/**
 * Portal guru (login NIP, tanpa better-auth) — sama convention guru-health.
 *
 * GET /api/guru-berkas?classroom_id=X&nip=Y
 * Daftar siswa satu kelas beserta status unggah berkas (unggahan publik).
 * Hanya wali kelas dari kelas tersebut yang boleh melihat.
 */
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams
    const classroomId = Number(params.get("classroom_id"))
    const nip = params.get("nip")

    if (!classroomId || Number.isNaN(classroomId)) {
      return NextResponse.json(
        { error: "classroom_id wajib diisi" },
        { status: 400 }
      )
    }
    if (!nip?.trim()) {
      return NextResponse.json({ error: "nip wajib diisi" }, { status: 400 })
    }
    if (!(await isWaliKelas(classroomId, nip))) {
      return NextResponse.json(
        { error: "Anda bukan wali kelas untuk kelas ini" },
        { status: 403 }
      )
    }

    await ensureStudentFilesTable()

    const classroom = await pool.query(
      `SELECT id, name FROM classrooms WHERE id = $1 AND deleted_at IS NULL`,
      [classroomId]
    )
    if (!classroom.rowCount) {
      return NextResponse.json(
        { error: "Kelas tidak ditemukan" },
        { status: 404 }
      )
    }

    const result = await pool.query(
      `SELECT s.id, s.name, s.nis,
              f.id AS file_id,
              f.drive_file_name,
              f.size_bytes,
              f.created_at,
              f.updated_at,
              COALESCE(f.updated_at, f.created_at) AS uploaded_at
       FROM students s
       LEFT JOIN LATERAL (
         SELECT id, drive_file_name, size_bytes, created_at, updated_at
         FROM student_files
         WHERE student_id = s.id
           AND category = 'unggahan_siswa'
           AND deleted_at IS NULL
         ORDER BY updated_at DESC NULLS LAST, created_at DESC
         LIMIT 1
       ) f ON true
       WHERE s.classroom_id = $1
         AND s.deleted_at IS NULL
         AND (s.status = 'aktif' OR s.status IS NULL)
       ORDER BY (f.id IS NULL) DESC, s.name ASC`,
      [classroomId]
    )

    const students = result.rows.map((row) => ({
      ...row,
      sudah_unggah: Boolean(row.file_id),
      expected_file_name: `${String(row.name).trim()}.pdf`,
    }))

    const uploaded = students.filter((student) => student.sudah_unggah).length

    return NextResponse.json({
      classroom: classroom.rows[0],
      summary: {
        total: students.length,
        uploaded,
        missing: students.length - uploaded,
      },
      students,
    })
  } catch (error) {
    console.error("GET /api/guru-berkas", error)
    return NextResponse.json(
      { error: "Gagal memuat berkas kelas" },
      { status: 500 }
    )
  }
}
