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
          s.id AS student_id,
          s.name AS student_name,
          s.nis,
          c.id AS classroom_id,
          c.name AS classroom_name,
          to_char((a.date + interval '7 hours')::date, 'YYYY-MM-DD') AS alfa_date
        FROM attendance a
        JOIN students s ON s.id = a.student_id AND s.deleted_at IS NULL AND s.status = 'aktif'
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        WHERE a.deleted_at IS NULL
          AND lower(a.status) = 'alfa'
          AND EXTRACT(MONTH FROM (a.date + interval '7 hours')) = $1::int
          AND EXTRACT(YEAR FROM (a.date + interval '7 hours')) = $2::int
        ORDER BY c.name ASC NULLS LAST, s.name ASC, a.date ASC
      `,
      [month, year]
    )

    const classroomMap = new Map<
      string,
      {
        classroom_id: string | null
        classroom_name: string
        students: Map<
          string,
          {
            student_id: string
            student_name: string
            nis: string | null
            alfa_count: number
            alfa_dates: string[]
          }
        >
      }
    >()

    for (const row of result.rows) {
      const classroomKey = String(row.classroom_id || "no-class")
      if (!classroomMap.has(classroomKey)) {
        classroomMap.set(classroomKey, {
          classroom_id: row.classroom_id,
          classroom_name: row.classroom_name || "Tanpa Kelas",
          students: new Map(),
        })
      }
      const classroom = classroomMap.get(classroomKey)!
      const studentKey = String(row.student_id)
      if (!classroom.students.has(studentKey)) {
        classroom.students.set(studentKey, {
          student_id: studentKey,
          student_name: row.student_name,
          nis: row.nis,
          alfa_count: 0,
          alfa_dates: [],
        })
      }
      const student = classroom.students.get(studentKey)!
      student.alfa_count += 1
      student.alfa_dates.push(row.alfa_date)
    }

    const data = Array.from(classroomMap.values())
      .map((c) => ({
        classroom_id: c.classroom_id,
        classroom_name: c.classroom_name,
        students: Array.from(c.students.values()).sort(
          (a, b) => b.alfa_count - a.alfa_count
        ),
      }))
      .sort((a, b) => {
        const aTotal = a.students.reduce((s, st) => s + st.alfa_count, 0)
        const bTotal = b.students.reduce((s, st) => s + st.alfa_count, 0)
        return bTotal - aTotal
      })

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error fetching student alfa data:", error)
    return NextResponse.json(
      { error: "Failed to fetch student alfa data" },
      { status: 500 }
    )
  }
}
