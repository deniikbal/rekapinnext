import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { buildHealthReport, ensureHealthTables } from "@/lib/server/health"

// Portal guru (login NIP, tanpa better-auth) — sama convention guru-attendance.
// GET /api/guru-health?classroom_id=X&period_id=Y
export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams
    const classroomId = Number(sp.get("classroom_id"))
    const periodId = Number(sp.get("period_id"))
    if (!classroomId) return NextResponse.json({ error: "classroom_id wajib" }, { status: 400 })

    await ensureHealthTables()

    if (!periodId) {
      // Semua periode; default = yang sedang aktif hari ini (WIB),
      // fallback ke periode terbaru. Wali kelas boleh melihat kapan saja.
      const todayJakarta = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date())
      const p = await pool.query(
        `SELECT id, name, start_date::text, end_date::text,
                (start_date <= $1::date AND end_date >= $1::date) AS is_active
         FROM health_periods
         WHERE deleted_at IS NULL
         ORDER BY is_active DESC NULLS LAST, start_date DESC`,
        [todayJakarta]
      )
      const rows = p.rows.map(({ is_active, ...rest }) => rest) as typeof p.rows
      const activeRow = p.rows.find((r) => r.is_active) ?? p.rows[0] ?? null
      const active = activeRow
        ? { id: activeRow.id, name: activeRow.name, start_date: activeRow.start_date, end_date: activeRow.end_date }
        : null
      return NextResponse.json({
        periods: rows,
        period: active,
        report: null,
      })
    }

    const report = await buildHealthReport(periodId, classroomId)
    if (!report) return NextResponse.json({ error: "Periode tidak ditemukan" }, { status: 404 })
    return NextResponse.json({ report })
  } catch (e) {
    console.error("GET /api/guru-health", e)
    return NextResponse.json({ error: "Gagal memuat data" }, { status: 500 })
  }
}