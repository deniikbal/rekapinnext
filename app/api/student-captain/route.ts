import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

export async function GET(request: NextRequest) {
  try {
    const studentId = Number(request.nextUrl.searchParams.get("student_id"))

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "student_id wajib diisi" },
        { status: 400 }
      )
    }

    const captain = await pool.query(
      `SELECT id, classroom_id, is_chief FROM students WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [studentId]
    )

    if (!captain.rows[0]?.is_chief) {
      return NextResponse.json(
        { error: "Anda bukan ketua kelas" },
        { status: 403 }
      )
    }

    const classroomId = captain.rows[0].classroom_id
    const date = request.nextUrl.searchParams.get("date") || getJakartaDate()

    const classmates = await pool.query(
      `
        SELECT
          s.id,
          s.name,
          s.nis,
          a.status AS attendance_status,
          a.attendance_time
        FROM students s
        LEFT JOIN LATERAL (
          SELECT status, to_char(date + interval '7 hours', 'HH24:MI') AS attendance_time
          FROM attendance
          WHERE student_id = s.id
            AND (date + interval '7 hours')::date = $2::date
            AND deleted_at IS NULL
          ORDER BY updated_at DESC NULLS LAST
          LIMIT 1
        ) a ON true
        WHERE s.classroom_id = $1
          AND s.deleted_at IS NULL
          AND (s.status = 'aktif' OR s.status IS NULL)
        ORDER BY s.name ASC
      `,
      [classroomId, date]
    )

    return NextResponse.json({ classmates: classmates.rows, date })
  } catch (error) {
    console.error("Error fetching captain classmates:", error)
    return NextResponse.json(
      { error: "Gagal memuat data kelas" },
      { status: 500 }
    )
  }
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}
