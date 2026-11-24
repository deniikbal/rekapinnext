import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get("q")?.trim()

    if (!q || q.length < 2) {
      return NextResponse.json({ students: [] })
    }

    const result = await pool.query(
      `
        WITH violation_points AS (
          SELECT v.student_id, COALESCE(SUM(COALESCE(v.points, vt.points)), 0)::int AS total
          FROM violations v
          JOIN violation_types vt ON vt.id = v.violation_type_id AND vt.deleted_at IS NULL
          WHERE v.deleted_at IS NULL
          GROUP BY v.student_id
        ),
        reward_points AS (
          SELECT r.student_id, COALESCE(SUM(COALESCE(r.points, rt.points)), 0)::int AS total
          FROM rewards r
          JOIN reward_types rt ON rt.id = r.reward_type_id AND rt.deleted_at IS NULL
          WHERE r.deleted_at IS NULL
          GROUP BY r.student_id
        )
        SELECT
          s.id,
          s.name,
          s.nisn,
          s.nis,
          s.pob,
          to_char(s.dob, 'YYYY-MM-DD') AS dob,
          c.name AS classroom_name,
          s.gender,
          t.nama AS wali_kelas,
          t.nip AS nip_wali_kelas,
          COALESCE(vp.total, 0)::int AS violation_points,
          (COALESCE(vp.total, 0) - COALESCE(rp.total, 0))::int AS current_points
        FROM students s
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        LEFT JOIN teachers t ON t.id = c.teacher_id AND t.deleted_at IS NULL
        LEFT JOIN violation_points vp ON vp.student_id = s.id
        LEFT JOIN reward_points rp ON rp.student_id = s.id
        WHERE s.deleted_at IS NULL
          AND s.status = 'aktif'
          AND s.name ILIKE $1
        ORDER BY s.name ASC
        LIMIT 10
      `,
      [`%${q}%`]
    )

    return NextResponse.json({ students: result.rows })
  } catch (error) {
    console.error("Error searching students:", error)
    return NextResponse.json(
      { error: "Failed to search students" },
      { status: 500 }
    )
  }
}
