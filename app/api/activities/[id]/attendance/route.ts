import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { requireAdmin } from "@/lib/server/activity-log"
import { ensureActivitiesTables } from "@/lib/server/activities"

interface Params {
  params: Promise<{ id: string }>
}

const VALID_STATUSES = ["Hadir", "Tidak Hadir"]

interface AttendanceRecord {
  student_id: number
  status: string
}

/**
 * Simpan kehadiran kegiatan secara massal (per kelas).
 * Body: { records: [{ student_id, status }] }
 * Upsert batch tunggal via unnest — jauh lebih cepat daripada satu query per siswa.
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

    const body = (await request.json()) as { records?: AttendanceRecord[] }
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
      return NextResponse.json(
        { error: "Kegiatan tidak ditemukan" },
        { status: 404 }
      )
    }

    await client.query("BEGIN")

    const studentIds = records.map((r) => Number(r.student_id))
    const statuses = records.map((r) => String(r.status))

    const result = await client.query(
      `INSERT INTO activity_attendance (activity_id, student_id, status)
       SELECT $1, u.student_id, u.status
       FROM unnest($2::bigint[], $3::text[]) AS u(student_id, status)
       ON CONFLICT (activity_id, student_id)
       DO UPDATE SET status = EXCLUDED.status, updated_at = now()
       RETURNING (xmax = 0) AS was_inserted`,
      [activityId, studentIds, statuses]
    )

    let inserted = 0
    for (const row of result.rows) {
      if (row.was_inserted) inserted += 1
    }
    const updated = records.length - inserted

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

/**
 * Hapus kehadiran satu siswa dari kegiatan.
 * Body: { student_id: number }
 */
export async function DELETE(request: NextRequest, { params }: Params) {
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

    const body = (await request.json()) as { student_id?: number }
    const studentId = Number(body.student_id)

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `DELETE FROM activity_attendance
       WHERE activity_id = $1 AND student_id = $2
       RETURNING id`,
      [activityId, studentId]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data kehadiran tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("Error deleting activity attendance:", error)
    return NextResponse.json(
      { error: "Gagal menghapus kehadiran kegiatan" },
      { status: 500 }
    )
  }
}
