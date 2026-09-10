import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { ensureHealthTables } from "@/lib/server/health"

// GET /api/health/students?classroom_id=X
// Daftar siswi (gender='P') di satu kelas + measurement periode aktif.
export async function GET(request: NextRequest) {
  try {
    await ensureHealthTables()
    const classroomId = Number(request.nextUrl.searchParams.get("classroom_id"))
    const periodId = Number(request.nextUrl.searchParams.get("period_id"))
    if (!classroomId || !periodId) {
      return NextResponse.json({ error: "classroom_id dan period_id wajib" }, { status: 400 })
    }

    const r = await pool.query(
      `SELECT
         s.id AS student_id,
         s.name AS student_name,
         s.nis,
         hm.weight_kg::text,
         hm.waist_cm::text,
         hm.measured_at
       FROM students s
       LEFT JOIN health_measurements hm
         ON hm.student_id = s.id AND hm.period_id = $2
       WHERE s.classroom_id = $1
         AND s.gender = 'P'
         AND s.deleted_at IS NULL
         AND (s.status = 'aktif' OR s.status IS NULL)
       ORDER BY s.name`,
      [classroomId, periodId]
    )

    const period = await pool.query(
      `SELECT name, start_date::text, end_date::text FROM health_periods
       WHERE id=$1 AND deleted_at IS NULL`,
      [periodId]
    )

    return NextResponse.json({ period: period.rows[0] ?? null, students: r.rows })
  } catch (e) {
    console.error("GET /api/health/students", e)
    return NextResponse.json({ error: "Gagal memuat data siswi" }, { status: 500 })
  }
}