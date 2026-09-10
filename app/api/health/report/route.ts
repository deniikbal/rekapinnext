import { NextRequest, NextResponse } from "next/server"
import { headers } from "next/headers"
import { pool } from "@/lib/server/db"
import { auth } from "@/lib/auth"
import { buildHealthReport, ensureHealthTables } from "@/lib/server/health"

// GET /api/health/report?period_id=X&classroom_id=Y — khusus dashboard admin.
// Wali kelas pakai /api/guru-health (login NIP, bukan better-auth).
export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const role = (await pool.query(`SELECT role FROM "user" WHERE id=$1`, [session.user.id])).rows[0]?.role
    if (role !== "admin") {
      return NextResponse.json({ error: "Hanya admin yang boleh akses laporan ini" }, { status: 403 })
    }

    await ensureHealthTables()
    const periodId = Number(request.nextUrl.searchParams.get("period_id"))
    const classroomId = request.nextUrl.searchParams.get("classroom_id")
    if (!periodId) return NextResponse.json({ error: "period_id wajib" }, { status: 400 })

    const report = await buildHealthReport(periodId, classroomId ? Number(classroomId) : null)
    if (!report) return NextResponse.json({ error: "Periode tidak ditemukan" }, { status: 404 })
    return NextResponse.json(report)
  } catch (e) {
    console.error("GET /api/health/report", e)
    return NextResponse.json({ error: "Gagal memuat laporan" }, { status: 500 })
  }
}