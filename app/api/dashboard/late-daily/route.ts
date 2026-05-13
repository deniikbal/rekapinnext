import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const lateViolationTypeId = 1
const dayLabels = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"]

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const now = new Date()
    const month = searchParams.get("month") || String(now.getMonth() + 1)
    const year = searchParams.get("year") || String(now.getFullYear())

    const result = await pool.query<{
      date: string
      late_count: string
      students_count: string
      details: Array<{
        id: number
        student_name: string
        nis: string | null
        classroom: string | null
      }>
    }>(
      `
        SELECT
          (v.date + interval '7 hours')::date::text AS date,
          COUNT(v.id)::text AS late_count,
          COUNT(DISTINCT v.student_id)::text AS students_count,
          COALESCE(
            jsonb_agg(
              jsonb_build_object(
                'id', v.id,
                'student_name', s.name,
                'nis', s.nis,
                'classroom', c.name
              )
              ORDER BY c.name ASC NULLS LAST, s.name ASC
            ),
            '[]'::jsonb
          ) AS details
        FROM violations v
        JOIN students s ON s.id = v.student_id
          AND s.deleted_at IS NULL
          AND s.status = 'aktif'
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        WHERE v.deleted_at IS NULL
          AND v.violation_type_id = $1
          AND EXTRACT(MONTH FROM (v.date + interval '7 hours')::date) = $2::int
          AND EXTRACT(YEAR FROM (v.date + interval '7 hours')::date) = $3::int
        GROUP BY (v.date + interval '7 hours')::date
        ORDER BY (v.date + interval '7 hours')::date ASC
      `,
      [lateViolationTypeId, month, year]
    )

    return NextResponse.json(
      result.rows.map((row) => {
        const date = new Date(`${row.date}T00:00:00+07:00`)

        return {
          date: row.date,
          day: dayLabels[date.getDay()],
          lateCount: Number(row.late_count),
          studentsCount: Number(row.students_count),
          details: row.details.map((detail) => ({
            id: Number(detail.id),
            studentName: detail.student_name,
            nis: detail.nis,
            classroom: detail.classroom,
          })),
        }
      })
    )
  } catch (error) {
    console.error("Error fetching daily late violations:", error)
    return NextResponse.json(
      { error: "Failed to fetch daily late violations" },
      { status: 500 }
    )
  }
}
