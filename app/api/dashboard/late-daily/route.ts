import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getDayOfWeekFromDate } from "@/lib/utils"

const lateViolationTypeId = 1
const dayLabels = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"]

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const now = new Date()
    const month = searchParams.get("month") || String(now.getMonth() + 1)
    const year = searchParams.get("year") || String(now.getFullYear())
    const page = Math.max(1, Number(searchParams.get("page") || 1))
    const pageSize = Math.min(
      31,
      Math.max(1, Number(searchParams.get("pageSize") || 7))
    )
    const todayJakarta = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now)

    const baseWhere = `
      v.deleted_at IS NULL
      AND v.violation_type_id = $1
      AND EXTRACT(MONTH FROM (v.date + interval '7 hours')::date) = $2::int
      AND EXTRACT(YEAR FROM (v.date + interval '7 hours')::date) = $3::int
    `

    const rowsResult = await pool.query<{
      date: string
      late_count: string
      students_count: string
      details: Array<{
        id: number
        student_name: string
        nis: string | null
        classroom: string | null
      }>
    }>(
      `
        WITH filtered AS (
          SELECT v.id, v.student_id, (v.date + interval '7 hours')::date AS d
          FROM violations v
          WHERE ${baseWhere}
        ),
        agg AS (
          SELECT
            f.d::text AS date,
            COUNT(f.id)::text AS late_count,
            COUNT(DISTINCT f.student_id)::text AS students_count,
            jsonb_agg(
              jsonb_build_object(
                'id', v.id,
                'student_name', s.name,
                'nis', s.nis,
                'classroom', c.name
              )
              ORDER BY c.name ASC NULLS LAST, s.name ASC
            ) AS details
          FROM filtered f
          JOIN violations v ON v.id = f.id
          JOIN students s ON s.id = v.student_id
            AND s.deleted_at IS NULL
            AND s.status = 'aktif'
          LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
          GROUP BY f.d
        )
        SELECT date, late_count, students_count, details
        FROM agg
        ORDER BY date ASC
        LIMIT $4 OFFSET $5
      `,
      [lateViolationTypeId, month, year, pageSize, (page - 1) * pageSize]
    )

    const totalResult = await pool.query<{ c: string }>(
      `SELECT COUNT(DISTINCT (v.date + interval '7 hours')::date)::text AS c
       FROM violations v
       WHERE ${baseWhere}`,
      [lateViolationTypeId, month, year]
    )
    const total = Number(totalResult.rows[0]?.c || 0)
    const totalPages = Math.max(1, Math.ceil(total / pageSize))

    const todayResult = await pool.query<{
      date: string
      late_count: string
      students_count: string
      details: Array<{
        id: number
        student_name: string
        nis: string | null
        classroom: string | null
      }>
    }>(
      `
        SELECT
          (v.date + interval '7 hours')::date::text AS date,
          COUNT(v.id)::text AS late_count,
          COUNT(DISTINCT v.student_id)::text AS students_count,
          COALESCE(
            jsonb_agg(
              jsonb_build_object(
                'id', v.id,
                'student_name', s.name,
                'nis', s.nis,
                'classroom', c.name
              )
              ORDER BY c.name ASC NULLS LAST, s.name ASC
            ),
            '[]'::jsonb
          ) AS details
        FROM violations v
        JOIN students s ON s.id = v.student_id
          AND s.deleted_at IS NULL
          AND s.status = 'aktif'
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        WHERE ${baseWhere}
          AND (v.date + interval '7 hours')::date = $4::date
        GROUP BY (v.date + interval '7 hours')::date
      `,
      [lateViolationTypeId, month, year, todayJakarta]
    )

    const toItem = (row: {
      date: string
      late_count: string
      students_count: string
      details: Array<{
        id: number
        student_name: string
        nis: string | null
        classroom: string | null
      }>
    }) => ({
      date: row.date,
      day: dayLabels[getDayOfWeekFromDate(row.date) % 7],
      lateCount: Number(row.late_count),
      studentsCount: Number(row.students_count),
      details: row.details.map((detail) => ({
        id: Number(detail.id),
        studentName: detail.student_name,
        nis: detail.nis,
        classroom: detail.classroom,
      })),
    })

    return NextResponse.json({
      today: todayResult.rows[0] ? toItem(todayResult.rows[0]) : null,
      data: rowsResult.rows.map(toItem),
      page,
      pageSize,
      total,
      totalPages,
    })
  } catch (error) {
    console.error("Error fetching daily late violations:", error)
    return NextResponse.json(
      { error: "Failed to fetch daily late violations" },
      { status: 500 }
    )
  }
}
