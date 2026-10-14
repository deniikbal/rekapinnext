import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const result = await pool.query(
      `
      WITH violation_points AS (
        SELECT v.student_id, COALESCE(SUM(COALESCE(v.points, vt.points)), 0)::int AS total
        FROM violations v
        JOIN violation_types vt ON vt.id = v.violation_type_id AND vt.deleted_at IS NULL
        WHERE v.deleted_at IS NULL
        GROUP BY v.student_id
      )
      SELECT
        s.id,
        s.name,
        s.nisn,
        s.nis,
        s.pob,
        to_char(s.dob, 'YYYY-MM-DD') AS dob,
        c.name AS classroom_name,
        t.nama AS wali_kelas,
        t.nip AS nip_wali_kelas,
        COALESCE(vp.total, 0)::int AS violation_points
      FROM students s
      LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
      LEFT JOIN teachers t ON t.id = c.teacher_id AND t.deleted_at IS NULL
      LEFT JOIN violation_points vp ON vp.student_id = s.id
      WHERE s.deleted_at IS NULL
        AND s.id = $1
      LIMIT 1
      `,
      [id]
    )

    if (!result.rows.length) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ student: result.rows[0] })
  } catch (error) {
    console.error("Error fetching student:", error)
    return NextResponse.json(
      { error: "Failed to fetch student" },
      { status: 500 }
    )
  }
}
