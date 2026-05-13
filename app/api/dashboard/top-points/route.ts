import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const pageSize = 5

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, Number(searchParams.get("page") || 1))
    const offset = (page - 1) * pageSize

    const result = await pool.query<{
      total_count: string
      id: string
      name: string
      nis: string | null
      classroom: string | null
      violation_points: string
      reward_points: string
      total_points: string
    }>(
      `
        WITH violation_points AS (
          SELECT v.student_id, COALESCE(SUM(vt.points), 0)::int AS total
          FROM violations v
          JOIN violation_types vt ON vt.id = v.violation_type_id AND vt.deleted_at IS NULL
          WHERE v.deleted_at IS NULL
          GROUP BY v.student_id
        ), reward_points AS (
          SELECT r.student_id, COALESCE(SUM(rt.points), 0)::int AS total
          FROM rewards r
          JOIN reward_types rt ON rt.id = r.reward_type_id AND rt.deleted_at IS NULL
          WHERE r.deleted_at IS NULL
          GROUP BY r.student_id
        ), point_rows AS (
          SELECT
            s.id,
            s.name,
            s.nis,
            c.name AS classroom,
            COALESCE(vp.total, 0)::int AS violation_points,
            COALESCE(rp.total, 0)::int AS reward_points,
            (COALESCE(vp.total, 0) - COALESCE(rp.total, 0))::int AS total_points
          FROM students s
          LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
          LEFT JOIN violation_points vp ON vp.student_id = s.id
          LEFT JOIN reward_points rp ON rp.student_id = s.id
          WHERE s.deleted_at IS NULL AND (s.status = 'aktif' OR s.status IS NULL)
        )
        SELECT COUNT(*) OVER()::text AS total_count, *
        FROM point_rows
        ORDER BY total_points DESC, violation_points DESC, name ASC
        LIMIT $1 OFFSET $2
      `,
      [pageSize, offset]
    )

    const total = Number(result.rows[0]?.total_count ?? 0)

    return NextResponse.json({
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      data: result.rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        nis: row.nis,
        classroom: row.classroom,
        violationPoints: Number(row.violation_points),
        rewardPoints: Number(row.reward_points),
        totalPoints: Number(row.total_points),
      })),
    })
  } catch (error) {
    console.error("Error fetching top point students:", error)
    return NextResponse.json(
      { error: "Failed to fetch top point students" },
      { status: 500 }
    )
  }
}
