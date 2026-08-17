import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { requireAdmin, writeActivityLog } from "@/lib/server/activity-log"
import { ensureActivitiesTables } from "@/lib/server/activities"

/**
 * Absensi Kegiatan — API utama untuk daftar kegiatan & statistik kehadiran.
 * Status kehadiran sederhana: "Hadir" / "Tidak Hadir".
 */

export async function GET() {
  try {
    await ensureActivitiesTables()

    const actor = await requireAdmin(pool)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const result = await pool.query(`
      SELECT
        a.id,
        a.name,
        a.activity_date,
        a.created_at,
        COUNT(aa.id) FILTER (WHERE aa.status = 'Hadir')::int AS total_hadir,
        COUNT(aa.id) FILTER (WHERE aa.status = 'Tidak Hadir')::int AS total_tidak_hadir,
        COUNT(aa.id)::int AS total_terisi
      FROM activities a
      LEFT JOIN activity_attendance aa ON aa.activity_id = a.id
      WHERE a.deleted_at IS NULL
      GROUP BY a.id
      ORDER BY a.activity_date DESC, a.id DESC
    `)

    const activities = result.rows.map((row) => ({
      id: Number(row.id),
      name: row.name,
      activity_date:
        row.activity_date instanceof Date
          ? row.activity_date.toISOString().slice(0, 10)
          : String(row.activity_date).slice(0, 10),
      total_hadir: Number(row.total_hadir),
      total_tidak_hadir: Number(row.total_tidak_hadir),
      total_terisi: Number(row.total_terisi),
    }))

    return NextResponse.json({ activities })
  } catch (error) {
    console.error("Error listing activities:", error)
    return NextResponse.json(
      { error: "Gagal memuat daftar kegiatan" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureActivitiesTables()

    const actor = await requireAdmin(pool)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const name = String(body.name || "").trim()
    const activityDate = String(body.activity_date || "").trim()

    if (!name) {
      return NextResponse.json(
        { error: "Nama kegiatan wajib diisi" },
        { status: 400 }
      )
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(activityDate)) {
      return NextResponse.json(
        { error: "Tanggal kegiatan tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `INSERT INTO activities (name, activity_date, created_by_id, created_by_name)
       VALUES ($1, $2::date, $3, $4)
       RETURNING id, name, activity_date`,
      [name, activityDate, actor.id, actor.name]
    )

    const created = result.rows[0]

    await writeActivityLog({
      pool,
      request,
      action: "create",
      entity: "activity",
      entityId: String(created.id),
      description: `Membuat kegiatan ${name} (${activityDate})`,
    })

    return NextResponse.json({
      ok: true,
      activity: {
        id: Number(created.id),
        name: created.name,
        activity_date: String(created.activity_date).slice(0, 10),
      },
    })
  } catch (error) {
    console.error("Error creating activity:", error)
    return NextResponse.json(
      { error: "Gagal membuat kegiatan" },
      { status: 500 }
    )
  }
}