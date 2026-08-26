import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const studentId = searchParams.get("student_id")
    const month = searchParams.get("month")
    const year = searchParams.get("year")
    const now = new Date()

    if (!studentId) {
      return NextResponse.json(
        { error: "student_id is required" },
        { status: 400 }
      )
    }

    const m = month || String(now.getMonth() + 1)
    const y = year || String(now.getFullYear())

    const result = await pool.query<{
      date: string
      status: string
      description: string | null
    }>(
      `
        SELECT
          ((a.date + interval '7 hours'))::date::text AS date,
          a.status,
          a.description
        FROM attendance a
        WHERE a.student_id = $1::int
          AND a.deleted_at IS NULL
          AND lower(a.status) = 'alfa'
          AND EXTRACT(MONTH FROM (a.date + interval '7 hours')) = $2::int
          AND EXTRACT(YEAR FROM (a.date + interval '7 hours')) = $3::int
        ORDER BY (a.date + interval '7 hours') DESC
      `,
      [studentId, m, y]
    )

    return NextResponse.json(
      result.rows.map((row) => ({
        date: row.date,
        status: row.status,
        description: row.description,
      }))
    )
  } catch (error) {
    console.error("Error fetching alfa dates:", error)
    return NextResponse.json(
      { error: "Failed to fetch alfa dates" },
      { status: 500 }
    )
  }
}
