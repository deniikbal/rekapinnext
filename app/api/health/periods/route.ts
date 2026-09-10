import { NextRequest, NextResponse } from "next/server"
import { headers } from "next/headers"
import { pool } from "@/lib/server/db"
import { auth } from "@/lib/auth"
import { ensureHealthTables } from "@/lib/server/health"

export async function GET() {
  try {
    await ensureHealthTables()
    const r = await pool.query(
      `SELECT id, name, start_date::text, end_date::text, created_at
       FROM health_periods
       WHERE deleted_at IS NULL
       ORDER BY start_date DESC`
    )
    return NextResponse.json(r.rows)
  } catch (e) {
    console.error("GET /api/health/periods", e)
    return NextResponse.json({ error: "Gagal memuat periode" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const role = (await pool.query(`SELECT role FROM "user" WHERE id=$1`, [session.user.id])).rows[0]?.role
    if (role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    await ensureHealthTables()
    const body = await request.json()
    if (!body.name || !body.start_date || !body.end_date) {
      return NextResponse.json({ error: "name, start_date, end_date wajib" }, { status: 400 })
    }

    const r = await pool.query(
      `INSERT INTO health_periods (name, start_date, end_date)
       VALUES ($1, $2::date, $3::date) RETURNING id, name, start_date::text, end_date::text`,
      [body.name, body.start_date, body.end_date]
    )
    return NextResponse.json(r.rows[0], { status: 201 })
  } catch (e) {
    console.error("POST /api/health/periods", e)
    return NextResponse.json({ error: "Gagal membuat periode" }, { status: 500 })
  }
}