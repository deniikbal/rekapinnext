import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const studentId = Number(searchParams.get("student_id"))

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        SELECT
          v.id,
          to_char((v.date + interval '7 hours')::date, 'YYYY-MM-DD') AS date,
          vt.name AS violation_name,
          COALESCE(v.points, vt.points) AS points,
          vt.level,
          cat.name AS category_name
        FROM violations v
        JOIN violation_types vt ON vt.id = v.violation_type_id AND vt.deleted_at IS NULL
        LEFT JOIN categories cat ON cat.id = vt.category_id AND cat.deleted_at IS NULL
        WHERE v.deleted_at IS NULL AND v.student_id = $1
        ORDER BY v.date DESC, v.created_at DESC NULLS LAST
      `,
      [studentId]
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching report violation details:", error)
    return NextResponse.json(
      { error: "Failed to fetch violation details" },
      { status: 500 }
    )
  }
}
