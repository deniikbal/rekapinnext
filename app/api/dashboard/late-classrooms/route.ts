import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const lateViolationTypeId = 1

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const now = new Date()
    const month = searchParams.get("month") || String(now.getMonth() + 1)
    const year = searchParams.get("year") || String(now.getFullYear())

    const result = await pool.query<{
      classroom_id: string
      classroom: string
      homeroom: string
      late_count: string
      students_count: string
      details: Array<{
        id: number
        student_name: string
        nis: string | null
        date: string
      }>
    }>(
      `
        SELECT
          c.id::text AS classroom_id,
          c.name AS classroom,
          COALESCE(t.nama, '-') AS homeroom,
          COUNT(v.id)::text AS late_count,
          COUNT(DISTINCT v.student_id)::text AS students_count,
          COALESCE(
            jsonb_agg(
              jsonb_build_object(
                'id', v.id,
                'student_name', s.name,
                'nis', s.nis,
                'date', to_char((v.date + interval '7 hours')::date, 'YYYY-MM-DD')
              )
              ORDER BY (v.date + interval '7 hours')::date DESC, s.name ASC
            ),
            '[]'::jsonb
          ) AS details
        FROM violations v
        JOIN students s ON s.id = v.student_id
          AND s.deleted_at IS NULL
          AND s.status = 'aktif'
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        LEFT JOIN teachers t ON t.id = c.teacher_id AND t.deleted_at IS NULL
        WHERE v.deleted_at IS NULL
          AND v.violation_type_id = $1
          AND c.id IS NOT NULL
          AND EXTRACT(MONTH FROM (v.date + interval '7 hours')::date) = $2::int
          AND EXTRACT(YEAR FROM (v.date + interval '7 hours')::date) = $3::int
        GROUP BY c.id, c.name, t.nama
        ORDER BY COUNT(v.id) DESC, COUNT(DISTINCT v.student_id) DESC, c.name ASC
        LIMIT 6
      `,
      [lateViolationTypeId, month, year]
    )

    return NextResponse.json(
      result.rows.map((row) => ({
        classroomId: Number(row.classroom_id),
        classroom: row.classroom,
        homeroom: row.homeroom,
        lateCount: Number(row.late_count),
        studentsCount: Number(row.students_count),
        details: row.details.map((detail) => ({
          id: Number(detail.id),
          studentName: detail.student_name,
          nis: detail.nis,
          date: detail.date,
        })),
      }))
    )
  } catch (error) {
    console.error("Error fetching late classrooms:", error)
    return NextResponse.json(
      { error: "Failed to fetch late classrooms" },
      { status: 500 }
    )
  }
}
