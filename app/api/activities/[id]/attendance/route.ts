import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { requireAdmin } from "@/lib/server/activity-log"
import { ensureActivitiesTables } from "@/lib/server/activities"

interface Params {
  params: Promise<{ id: string }>
}

const VALID_STATUSES = ["Hadir", "Tidak Hadir"]

/**
 * Simpan kehadiran kegiatan secara massal (per kelas).
 * Body: { records: [{ student_id, status }] }
 * Upsert: jika sudah ada catatan untuk siswa di kegiatan ini, perbarui statusnya.
 */
export async function POST(request: NextRequest, { params }: Params) {
  const client = await pool.connect()
  try {
    await ensureActivitiesTables()

    const actor = await requireAdmin(pool)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const activityId = Number(id)

    if (!activityId || Number.isNaN(activityId)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    const body = await request.json()
    const records = Array.isArray(body.records) ? body.records : []

    if (records.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data kehadiran dikirim" },
        { status: 400 }
      )
    }

    // Validasi semua record dulu
    for (const record of records) {
      const studentId = Number(record.student_id)
      const status = String(record.status)
      if (!studentId || Number.isNaN(studentId)) {
        return NextResponse.json(
          { error: "ID siswa tidak valid" },
          { status: 400 }
        )
      }
      if (!VALID_STATUSES.includes(status)) {
        return NextResponse.json(
          { error: `Status tidak valid untuk siswa ${studentId}: ${status}` },
          { status: 400 }
        )
      }
    }

    const activityResult = await client.query(
      `SELECT id FROM activities WHERE id = $1 AND deleted_at IS NULL`,
      [activityId]
    )
    if (!activityResult.rows[0]) {
      return NextResponse.json({ error: "Kegiatan tidak ditemukan" }, { status: 404 })
    }

    await client.query("BEGIN")

    let updated = 0
    let inserted = 0

    for (const record of records) {
      const studentId = Number(record.student_id)
      const status = String(record.status)

      const result = await client.query(
        `INSERT INTO activity_attendance (activity_id, student_id, status)
         VALUES ($1, $2, $3)
         ON CONFLICT (activity_id, student_id)
         DO UPDATE SET status = EXCLUDED.status, updated_at = now()
         RETURNING (xmax = 0) AS was_inserted`,
        [activityId, studentId, status]
      )

      const wasInserted = result.rows[0]?.was_inserted
      if (wasInserted) {
        inserted += 1
      } else {
        updated += 1
      }
    }

    await client.query("COMMIT")

    return NextResponse.json({
      ok: true,
      saved: records.length,
      inserted,
      updated,
    })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error saving activity attendance:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan kehadiran kegiatan" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}