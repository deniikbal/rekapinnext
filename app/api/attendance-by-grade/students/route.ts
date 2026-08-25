import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const classroomId = searchParams.get("classroom_id")
    const month = searchParams.get("month")
    const year = searchParams.get("year")
    const now = new Date()

    if (!classroomId) {
      return NextResponse.json(
        { error: "classroom_id is required" },
        { status: 400 }
      )
    }

    const m = month || String(now.getMonth() + 1)
    const y = year || String(now.getFullYear())

    const result = await pool.query<{
      student_id: number
      student_name: string
      nis: string | null
      alfa_count: string
    }>(
      `
        SELECT
          s.id AS student_id,
          s.name AS student_name,
          s.nis,
          COUNT(a.id) FILTER (WHERE lower(a.status) = 'alfa')::text AS alfa_count
        FROM students s
        LEFT JOIN attendance a ON a.student_id = s.id
          AND a.deleted_at IS NULL
          AND EXTRACT(MONTH FROM (a.date + interval '7 hours')) = $1::int
          AND EXTRACT(YEAR FROM (a.date + interval '7 hours')) = $2::int
        WHERE s.classroom_id = $3::int
          AND s.deleted_at IS NULL
          AND s.status = 'aktif'
        GROUP BY s.id, s.name, s.nis
        HAVING COUNT(a.id) FILTER (WHERE lower(a.status) = 'alfa') > 0
        ORDER BY COUNT(a.id) FILTER (WHERE lower(a.status) = 'alfa') DESC, s.name ASC
      `,
      [m, y, classroomId]
    )

    return NextResponse.json(
      result.rows.map((row) => ({
        studentId: Number(row.student_id),
        studentName: row.student_name,
        nis: row.nis,
        alfaCount: Number(row.alfa_count),
      }))
    )
  } catch (error) {
    console.error("Error fetching alfa students:", error)
    return NextResponse.json(
      { error: "Failed to fetch alfa students" },
      { status: 500 }
    )
  }
}
