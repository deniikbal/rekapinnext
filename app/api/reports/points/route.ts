import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const classroomId = searchParams.get("classroom_id")

    const values: Array<string | number> = []
    const conditions = [
      "s.deleted_at IS NULL",
      "(s.status = 'aktif' OR s.status IS NULL)",
    ]

    if (classroomId && classroomId !== "all") {
      values.push(Number(classroomId))
      conditions.push(`s.classroom_id = $${values.length}`)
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
          s.nis,
          c.id AS classroom_id,
          c.name AS classroom,
          COALESCE(vp.total, 0)::int AS violation_points,
          COALESCE(rp.total, 0)::int AS reward_points,
          -- Poin pelanggaran bernilai negatif, reward positif:
          -- total = penjumlahan reward (+) dan pelanggaran (−)
          (COALESCE(rp.total, 0) - COALESCE(vp.total, 0))::int AS total_points
        FROM students s
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        LEFT JOIN violation_points vp ON vp.student_id = s.id
        LEFT JOIN reward_points rp ON rp.student_id = s.id
        WHERE ${conditions.join(" AND ")}
        ORDER BY total_points ASC, violation_points DESC, s.name ASC
      `,
      values
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching point reports:", error)
    return NextResponse.json(
      { error: "Failed to fetch point reports" },
      { status: 500 }
    )
  }
}
