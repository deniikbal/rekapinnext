import { NextRequest, NextResponse } from "next/server"
import { headers } from "next/headers"
import { pool } from "@/lib/server/db"
import { auth } from "@/lib/auth"
import { ensureHealthTables } from "@/lib/server/health"

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const role = (await pool.query(`SELECT role FROM "user" WHERE id=$1`, [session.user.id])).rows[0]?.role
    if (role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    await ensureHealthTables()
    const id = Number((await params).id)
    const body = await request.json()
    await pool.query(
      `UPDATE health_periods SET name=$1, start_date=$2::date, end_date=$3::date, updated_at=now()
       WHERE id=$4 AND deleted_at IS NULL`,
      [body.name, body.start_date, body.end_date, id]
    )
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error("PUT /api/health/periods/[id]", e)
    return NextResponse.json({ error: "Gagal update periode" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const role = (await pool.query(`SELECT role FROM "user" WHERE id=$1`, [session.user.id])).rows[0]?.role
    if (role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    await ensureHealthTables()
    const id = Number((await params).id)
    await pool.query(`UPDATE health_periods SET deleted_at=now() WHERE id=$1`, [id])
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error("DELETE /api/health/periods/[id]", e)
    return NextResponse.json({ error: "Gagal hapus periode" }, { status: 500 })
  }
}