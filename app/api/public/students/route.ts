import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const search = request.nextUrl.searchParams.get("q") || ""

    const result = await pool.query(
      `
        SELECT
          s.id,
          s.name,
          s.nis,
          s.classroom_id,
          COALESCE(c.name, '-') AS classroom_name,
          COALESCE(t.nama, '-') AS homeroom_teacher_name
        FROM students s
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        LEFT JOIN teachers t ON t.id = c.teacher_id AND t.deleted_at IS NULL
        WHERE s.deleted_at IS NULL AND s.status = 'aktif'
          AND (
            $1 = ''
            OR s.name ILIKE $2
            OR s.nis ILIKE $2
          )
        ORDER BY s.name ASC
        LIMIT 50
      `,
      [search, `%${search}%`]
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching public students:", error)
    return NextResponse.json(
      { error: "Gagal memuat data siswa" },
      { status: 500 }
    )
  }
}
