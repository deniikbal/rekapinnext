import { NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getDayOfWeekFromDate } from "@/lib/utils"

const dayLabels = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"]

export async function GET() {
  try {
    const result = await pool.query<{
      date: string
      hadir: string
      izin: string
      alfa: string
      total_students: string
    }>(`
      WITH week_days AS (
        SELECT generate_series(
          ((now() AT TIME ZONE 'Asia/Jakarta')::date - ((EXTRACT(DOW FROM (now() AT TIME ZONE 'Asia/Jakarta'))::int + 6) % 7))::date,
          LEAST(
            ((now() AT TIME ZONE 'Asia/Jakarta')::date - ((EXTRACT(DOW FROM (now() AT TIME ZONE 'Asia/Jakarta'))::int + 6) % 7) + 5)::date,
            (now() AT TIME ZONE 'Asia/Jakarta')::date
          ),
          interval '1 day'
        )::date AS date
      ), active_students AS (
        SELECT id
        FROM students
        WHERE deleted_at IS NULL AND status = 'aktif'
      ), daily_student_status AS (
        SELECT
          wd.date,
          s.id AS student_id,
          latest_attendance.status
        FROM week_days wd
        CROSS JOIN active_students s
        LEFT JOIN LATERAL (
          SELECT attendance_row.status
          FROM attendance attendance_row
          WHERE attendance_row.student_id = s.id
            AND (attendance_row.date + interval '7 hours')::date = wd.date
            AND attendance_row.deleted_at IS NULL
          ORDER BY
            attendance_row.updated_at DESC NULLS LAST,
            attendance_row.created_at DESC NULLS LAST
          LIMIT 1
        ) latest_attendance ON true
      )
      SELECT
        date::text,
        COUNT(student_id)::text AS total_students,
        COUNT(*) FILTER (WHERE lower(status) = 'hadir')::text AS hadir,
        COUNT(*) FILTER (WHERE lower(status) IN ('izin', 'sakit'))::text AS izin,
        COUNT(*) FILTER (WHERE lower(status) = 'alfa')::text AS alfa
      FROM daily_student_status
      GROUP BY date
      ORDER BY date
    `)

    const data = result.rows.map((row) => {
      const total = Number(row.total_students)

      return {
        day: dayLabels[getDayOfWeekFromDate(row.date) % 7],
        date: row.date,
        hadir: toPercentage(Number(row.hadir), total),
        izin: toPercentage(Number(row.izin), total),
        alfa: toPercentage(Number(row.alfa), total),
      }
    })

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error fetching weekly attendance trend:", error)
    return NextResponse.json(
      { error: "Failed to fetch weekly attendance trend" },
      { status: 500 }
    )
  }
}

function toPercentage(value: number, total: number) {
  if (total <= 0) return 0
  return Math.round((value / total) * 10000) / 100
}
