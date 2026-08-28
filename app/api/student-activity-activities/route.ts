import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { ensureActivitiesTables } from "@/lib/server/activities"

export async function GET(request: NextRequest) {
  try {
    await ensureActivitiesTables()

    const studentId = Number(request.nextUrl.searchParams.get("student_id"))

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    const studentResult = await pool.query(
      `
      SELECT id, classroom_id
      FROM students
      WHERE id = $1
        AND deleted_at IS NULL
        AND (status = 'aktif' OR status IS NULL)
      LIMIT 1
      `,
      [studentId]
    )

    if (!studentResult.rows[0]) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan atau tidak aktif" },
        { status: 404 }
      )
    }

    const classroomId = studentResult.rows[0].classroom_id

    const activitiesResult = await pool.query(
      `
      SELECT
        a.id,
        a.name,
        a.activity_date::text,
        a.is_all_classes,
        a.start_time,
        a.end_time,
        CASE WHEN aa.id IS NOT NULL THEN true ELSE false END AS already_attended,
        aa.status AS attendance_status
      FROM activities a
      LEFT JOIN activity_attendance aa
        ON aa.activity_id = a.id AND aa.student_id = $1
      WHERE a.deleted_at IS NULL
        AND (
          a.is_all_classes = true
          OR a.id IN (
            SELECT activity_id FROM activity_classrooms WHERE classroom_id = $2
          )
        )
      ORDER BY a.activity_date DESC, a.id DESC
      `,
      [studentId, classroomId]
    )

    const activities = activitiesResult.rows.map((row) => ({
      id: Number(row.id),
      name: row.name,
      activity_date: String(row.activity_date).slice(0, 10),
      is_all_classes: Boolean(row.is_all_classes),
      start_time: row.start_time ? String(row.start_time).slice(0, 5) : null,
      end_time: row.end_time ? String(row.end_time).slice(0, 5) : null,
      already_attended: Boolean(row.already_attended),
      attendance_status: row.attendance_status || null,
    }))

    return NextResponse.json({ activities })
  } catch (error) {
    console.error("Error fetching student activities:", error)
    return NextResponse.json(
      { error: "Gagal memuat daftar kegiatan" },
      { status: 500 }
    )
  }
}
