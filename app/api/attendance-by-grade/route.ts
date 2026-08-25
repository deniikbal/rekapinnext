import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const now = new Date()
    const month = searchParams.get("month") || String(now.getMonth() + 1)
    const year = searchParams.get("year") || String(now.getFullYear())

    const result = await pool.query(
      `
        SELECT
          c.id AS classroom_id,
          c.name AS classroom_name,
          COUNT(a.id) AS total_records,
          COUNT(a.id) FILTER (WHERE lower(a.status) = 'hadir') AS hadir_count,
          COUNT(a.id) FILTER (WHERE lower(a.status) = 'alfa') AS alfa_count
        FROM classrooms c
        JOIN students s ON s.classroom_id = c.id AND s.deleted_at IS NULL AND s.status = 'aktif'
        LEFT JOIN attendance a ON a.student_id = s.id
          AND a.deleted_at IS NULL
          AND EXTRACT(MONTH FROM (a.date + interval '7 hours')) = $1::int
          AND EXTRACT(YEAR FROM (a.date + interval '7 hours')) = $2::int
        WHERE c.deleted_at IS NULL
        GROUP BY c.id, c.name
        ORDER BY c.name
      `,
      [month, year]
    )

    // Group by grade prefix (X, XI, XII)
    const gradeMap: Record<
      string,
      {
        percentage: number
        classes: {
          classroomId: number
          name: string
          percentage: number
          alfa: number
        }[]
      }
    > = {}

    for (const row of result.rows) {
      const match = row.classroom_name.match(/^(XII|XI|X)/i)
      const grade = match ? match[1].toUpperCase() : "Lainnya"
      const total = Number(row.total_records)
      const hadir = Number(row.hadir_count)
      const alfa = Number(row.alfa_count)
      const percentage =
        total > 0 ? Math.round((hadir / total) * 10000) / 100 : 0

      if (!gradeMap[grade]) {
        gradeMap[grade] = { percentage: 0, classes: [] }
      }
      gradeMap[grade].classes.push({
        classroomId: Number(row.classroom_id),
        name: row.classroom_name,
        percentage,
        alfa,
      })
    }

    // Calculate grade-level percentage, sort descending
    const gradeOrder = ["XII", "XI", "X", "Lainnya"]
    const data = gradeOrder
      .filter((g) => gradeMap[g])
      .map((grade) => {
        const classes = gradeMap[grade].classes.sort(
          (a, b) => b.percentage - a.percentage
        )
        const avg =
          classes.length > 0
            ? Math.round(
                (classes.reduce((sum, c) => sum + c.percentage, 0) /
                  classes.length) *
                  100
              ) / 100
            : 0
        return { grade, percentage: avg, classes }
      })
      .sort((a, b) => b.percentage - a.percentage)

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error fetching attendance by grade:", error)
    return NextResponse.json(
      { error: "Failed to fetch attendance by grade" },
      { status: 500 }
    )
  }
}
