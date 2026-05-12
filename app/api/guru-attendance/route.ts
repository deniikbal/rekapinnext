import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

export async function GET(request: NextRequest) {
  try {
    const classroomId = request.nextUrl.searchParams.get("classroom_id")
    const date = request.nextUrl.searchParams.get("date") || getJakartaDate()

    if (!classroomId) {
      return NextResponse.json({ error: "classroom_id wajib" }, { status: 400 })
    }

    const result = await pool.query(
      `SELECT s.id, s.name, s.nis, a.status, 
        CASE WHEN a.date IS NOT NULL THEN to_char(a.date + interval '7 hours', 'HH24:MI') ELSE NULL END AS attendance_time
       FROM students s
       LEFT JOIN LATERAL (
         SELECT status, date FROM attendance
         WHERE student_id = s.id AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL
         ORDER BY updated_at DESC NULLS LAST LIMIT 1
       ) a ON true
       WHERE s.classroom_id = $1 AND s.deleted_at IS NULL AND (s.status = 'aktif' OR s.status IS NULL)
       ORDER BY s.name ASC`,
      [classroomId, date]
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error guru attendance GET:", error)
    return NextResponse.json({ error: "Gagal memuat data" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { student_id, status, date } = await request.json()
    const targetDate = date || getJakartaDate()

    if (!student_id || !status) {
      return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 })
    }

    const existing = await pool.query(
      `SELECT id FROM attendance WHERE student_id = $1 AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL LIMIT 1`,
      [student_id, targetDate]
    )

    if (existing.rows[0]?.id) {
      await pool.query(
        `UPDATE attendance SET status = $1, updated_at = now() WHERE id = $2`,
        [status, existing.rows[0].id]
      )
    } else {
      await pool.query(
        `INSERT INTO attendance (student_id, date, status, created_at, updated_at) VALUES ($1, timezone('UTC', now()), $2, now(), now())`,
        [student_id, status]
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error guru attendance POST:", error)
    return NextResponse.json({ error: "Gagal menyimpan" }, { status: 500 })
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
