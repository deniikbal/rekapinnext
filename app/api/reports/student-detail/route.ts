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

    const [studentResult, violationsResult, rewardsResult] = await Promise.all([
      pool.query(
        `
          SELECT s.id, s.name, s.nis, c.name AS class_name
          FROM students s
          LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
          WHERE s.id = $1 AND s.deleted_at IS NULL
          LIMIT 1
        `,
        [studentId]
      ),
      pool.query(
        `
          SELECT v.id, vt.name, COALESCE(v.points, vt.points) AS points, to_char((v.date + interval '7 hours')::date, 'YYYY-MM-DD') AS date,
                 vt.level, cat.name AS category_name
          FROM violations v
          JOIN violation_types vt ON vt.id = v.violation_type_id AND vt.deleted_at IS NULL
          LEFT JOIN categories cat ON cat.id = vt.category_id AND cat.deleted_at IS NULL
          WHERE v.deleted_at IS NULL AND v.student_id = $1
          ORDER BY v.date ASC, v.created_at ASC NULLS LAST
        `,
        [studentId]
      ),
      pool.query(
        `
          SELECT r.id, rt.name, COALESCE(r.points, rt.points) AS points, to_char((r.date + interval '7 hours')::date, 'YYYY-MM-DD') AS date,
                 cat.name AS category_name
          FROM rewards r
          JOIN reward_types rt ON rt.id = r.reward_type_id AND rt.deleted_at IS NULL
          LEFT JOIN categories cat ON cat.id = rt.category_id AND cat.deleted_at IS NULL
          WHERE r.deleted_at IS NULL AND r.student_id = $1
          ORDER BY r.date ASC, r.created_at ASC NULLS LAST
        `,
        [studentId]
      ),
    ])

    const student = studentResult.rows[0]

    if (!student) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({
      student: {
        id: student.id,
        name: student.name,
        nis: student.nis,
        className: student.class_name,
      },
      violations: violationsResult.rows,
      rewards: rewardsResult.rows,
    })
  } catch (error) {
    console.error("Error fetching student report detail:", error)
    return NextResponse.json(
      { error: "Failed to fetch student report detail" },
      { status: 500 }
    )
  }
}
