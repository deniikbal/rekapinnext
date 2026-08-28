import { NextRequest, NextResponse } from "next/server"
import { unlink } from "fs/promises"
import path from "path"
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

async function unlinkPhoto(photoUrl: string | null | undefined) {
  if (!photoUrl) return
  try {
    const absPath = path.join(process.cwd(), "public", photoUrl)
    await unlink(absPath)
  } catch {
    // file sudah tidak ada, ignore
  }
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

    // Ambil foto yang akan dihapus (status berubah dari Hadir → Tidak Hadir)
    const toCleanup = await client.query(
      `SELECT student_id, photo_url FROM activity_attendance
       WHERE activity_id = $1 AND student_id = ANY($2) AND status = 'Hadir'
         AND photo_url IS NOT NULL`,
      [activityId, studentIds]
    )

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

    // Hapus file foto di luar transaksi (tidak kritis)
    const idsToChange = records
      .filter((r) => String(r.status) !== "Hadir")
      .map((r) => Number(r.student_id))
    for (const row of toCleanup.rows) {
      if (idsToChange.includes(Number(row.student_id))) {
        await unlinkPhoto(row.photo_url as string)
      }
    }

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
 * Hapus kehadiran satu siswa dari kegiatan + foto dari disk.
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
       RETURNING photo_url`,
      [activityId, studentId]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data kehadiran tidak ditemukan" },
        { status: 404 }
      )
    }

    await unlinkPhoto(result.rows[0]?.photo_url)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("Error deleting activity attendance:", error)
    return NextResponse.json(
      { error: "Gagal menghapus kehadiran kegiatan" },
      { status: 500 }
    )
  }
}
