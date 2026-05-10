import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get("start_date")
    const endDate = searchParams.get("end_date")
    const classroomId = searchParams.get("classroom_id")

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "Rentang tanggal wajib diisi" },
        { status: 400 }
      )
    }

    const values: Array<string | number> = [startDate, endDate]
    const conditions = [
      "s.deleted_at IS NULL",
      "(s.status = 'aktif' OR s.status IS NULL)",
    ]

    if (classroomId && classroomId !== "all") {
      values.push(Number(classroomId))
      conditions.push(`s.classroom_id = $${values.length}`)
    }

    const result = await pool.query(
      `
        WITH attendance_records AS (
          SELECT
            a.student_id,
            (a.date + interval '7 hours')::date AS attendance_date,
            lower(a.status) AS status
          FROM attendance a
          WHERE a.deleted_at IS NULL
            AND (a.date + interval '7 hours')::date BETWEEN $1::date AND $2::date
        ),
        attendance_summary AS (
          SELECT
            ar.student_id,
            SUM(CASE WHEN ar.status = 'hadir' THEN 1 ELSE 0 END)::int AS hadir,
            SUM(CASE WHEN ar.status = 'sakit' THEN 1 ELSE 0 END)::int AS sakit,
            SUM(CASE WHEN ar.status = 'izin' THEN 1 ELSE 0 END)::int AS izin,
            SUM(CASE WHEN ar.status = 'alfa' THEN 1 ELSE 0 END)::int AS alfa
          FROM attendance_records ar
          GROUP BY ar.student_id
        ),
        attendance_daily AS (
          SELECT
            daily.student_id,
            jsonb_object_agg(daily.attendance_date, daily.status) AS daily
          FROM (
            SELECT
              ar.student_id,
              ar.attendance_date,
              max(ar.status) AS status
            FROM attendance_records ar
            GROUP BY ar.student_id, ar.attendance_date
          ) daily
          GROUP BY daily.student_id
        )
        SELECT
          s.id,
          s.name,
          s.nis,
          c.id AS classroom_id,
          c.name AS classroom,
          COALESCE(summary.hadir, 0)::int AS hadir,
          COALESCE(summary.sakit, 0)::int AS sakit,
          COALESCE(summary.izin, 0)::int AS izin,
          COALESCE(summary.alfa, 0)::int AS alfa,
          COALESCE(daily.daily, '{}'::jsonb) AS daily,
          (
            COALESCE(summary.hadir, 0) +
            COALESCE(summary.sakit, 0) +
            COALESCE(summary.izin, 0) +
            COALESCE(summary.alfa, 0)
          )::int AS total
        FROM students s
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        LEFT JOIN attendance_summary summary ON summary.student_id = s.id
        LEFT JOIN attendance_daily daily ON daily.student_id = s.id
        WHERE ${conditions.join(" AND ")}
        ORDER BY c.name ASC NULLS LAST, s.name ASC
      `,
      values
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching attendance reports:", error)
    return NextResponse.json(
      { error: "Failed to fetch attendance reports" },
      { status: 500 }
    )
  }
}
