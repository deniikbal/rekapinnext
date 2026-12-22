import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { getCurrentActor } from "@/lib/server/activity-log"
import { ensureStudentFilesTable } from "@/lib/server/student-files"

export const dynamic = "force-dynamic"

const ALLOWED_ROLES = new Set(["admin", "kesiswaan", "guru_bk"])

/**
 * GET /api/student-files/overview?classroom_id=&q=
 * Daftar siswa + status unggahan berkas (unggahan publik) untuk tabel dashboard.
 * Ringkasan (total/sudah/belum) dihitung dari cakupan kelas + pencarian,
 * bukan dari filter status, supaya angka kartu statistik tetap utuh.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await getCurrentActor(pool, request)
    const role = actor.role?.toLowerCase() ?? ""
    if (!ALLOWED_ROLES.has(role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureStudentFilesTable()

    const params = request.nextUrl.searchParams
    const classroomId = Number(params.get("classroom_id") ?? "")
    const hasClassroom = classroomId > 0 && !Number.isNaN(classroomId)
    const search = params.get("q")?.trim() ?? ""

    const result = await pool.query(
      `WITH publik AS (
         SELECT DISTINCT ON (student_id)
                student_id, id AS file_id, drive_file_name, mime_type, size_bytes,
                COALESCE(updated_at, created_at) AS uploaded_at
         FROM student_files
         WHERE category = 'unggahan_siswa' AND deleted_at IS NULL
         ORDER BY student_id, updated_at DESC NULLS LAST, created_at DESC
       ),
       jumlah AS (
         SELECT student_id, COUNT(*)::int AS total
         FROM student_files
         WHERE deleted_at IS NULL
         GROUP BY student_id
       )
       SELECT s.id, s.name, s.nis,
              s.classroom_id,
              COALESCE(c.name, '-') AS classroom_name,
              publik.file_id AS public_file_id,
              publik.drive_file_name AS public_file_name,
              publik.mime_type AS public_mime,
              publik.size_bytes AS public_size,
              publik.uploaded_at AS public_uploaded_at,
              COALESCE(jumlah.total, 0) AS total_files
       FROM students s
       LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
       LEFT JOIN publik ON publik.student_id = s.id
       LEFT JOIN jumlah ON jumlah.student_id = s.id
       WHERE s.deleted_at IS NULL
         AND (s.status = 'aktif' OR s.status IS NULL)
         AND ($1::bigint IS NULL OR s.classroom_id = $1::bigint)
         AND (
           $2::text = ''
           OR s.name ILIKE $2
           OR s.nis ILIKE $2
           OR s.nisn ILIKE $2
         )
       ORDER BY s.classroom_id NULLS LAST, s.name ASC
       LIMIT 5000`,
      [hasClassroom ? classroomId : null, search ? `%${search}%` : ""]
    )

    const students = result.rows.map((row) => ({
      ...row,
      sudah_unggah: Boolean(row.public_file_id),
      expected_file_name: `${String(row.name).trim()}.pdf`,
    }))

    const uploaded = students.filter((student) => student.sudah_unggah).length

    const classrooms = await pool.query(
      `SELECT c.id, c.name
       FROM classrooms c
       WHERE c.deleted_at IS NULL
       ORDER BY
         regexp_replace(c.name, '[0-9].*$', ''),
         COALESCE((regexp_match(c.name, '([0-9]+)'))[1]::int, 0),
         c.name ASC`
    )

    return NextResponse.json({
      summary: {
        total: students.length,
        uploaded,
        missing: students.length - uploaded,
      },
      classrooms: classrooms.rows,
      students,
    })
  } catch (error) {
    console.error("GET /api/student-files/overview", error)
    return NextResponse.json(
      { error: "Gagal memuat ringkasan berkas siswa" },
      { status: 500 }
    )
  }
}
