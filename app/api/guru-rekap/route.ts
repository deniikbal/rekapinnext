import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams
    const classroomId = params.get("classroom_id")
    const startDate = params.get("start_date")
    const endDate = params.get("end_date")
    const month = params.get("month")

    if (!classroomId) {
      return NextResponse.json({ error: "classroom_id wajib" }, { status: 400 })
    }

    let start: string, end: string
    if (startDate && endDate) {
      start = startDate
      end = endDate
    } else if (month) {
      start = `${month}-01`
      end = `${month}-31`
    } else {
      return NextResponse.json(
        { error: "Range tanggal wajib" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `SELECT
        s.id, s.name, s.nis,
        COUNT(CASE WHEN lower(a.status) = 'hadir' THEN 1 END)::int AS hadir,
        COUNT(CASE WHEN lower(a.status) = 'sakit' THEN 1 END)::int AS sakit,
        COUNT(CASE WHEN lower(a.status) = 'izin' THEN 1 END)::int AS izin,
        COUNT(CASE WHEN lower(a.status) = 'alfa' THEN 1 END)::int AS alfa
       FROM students s
       LEFT JOIN attendance a ON a.student_id = s.id
         AND (a.date + interval '7 hours')::date >= $2::date
         AND (a.date + interval '7 hours')::date <= $3::date
         AND a.deleted_at IS NULL
       WHERE s.classroom_id = $1 AND s.deleted_at IS NULL AND (s.status = 'aktif' OR s.status IS NULL)
       GROUP BY s.id, s.name, s.nis
       ORDER BY s.name ASC`,
      [classroomId, start, end]
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error guru rekap:", error)
    return NextResponse.json({ error: "Gagal memuat rekap" }, { status: 500 })
  }
}
