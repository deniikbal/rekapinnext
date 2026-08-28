import { NextRequest, NextResponse } from "next/server"
import { unlink } from "fs/promises"
import path from "path"

import { pool } from "@/lib/server/db"
import { ensureActivitiesTables } from "@/lib/server/activities"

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
 * Simpan kehadiran kegiatan oleh wali kelas.
 *
 * Autentikasi: wali kelas tidak punya session better-auth. Validasi dilakukan
 * dengan mencocokkan `classroom_id` di body terhadap relasi guru↔kelas:
 *   - Kegiatan harus terkait dengan classroom_id (lewat activity_classrooms ATAU is_all_classes)
 *   - Guru harus menjadi wali dari classroom_id tsb
 *
 * Body: { activity_id, classroom_id, records: [{ student_id, status }] }
 */
export async function POST(request: NextRequest) {
  const client = await pool.connect()
  try {
    await ensureActivitiesTables()

    const body = (await request.json()) as {
      activity_id?: number
      classroom_id?: number
      records?: AttendanceRecord[]
    }

    const activityId = Number(body.activity_id)
    const classroomId = Number(body.classroom_id)
    const records = Array.isArray(body.records) ? body.records : []

    if (!activityId || Number.isNaN(activityId)) {
      return NextResponse.json({ error: "ID kegiatan tidak valid" }, { status: 400 })
    }
    if (!classroomId || Number.isNaN(classroomId)) {
      return NextResponse.json({ error: "ID kelas tidak valid" }, { status: 400 })
    }
    if (records.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data kehadiran dikirim" },
        { status: 400 },
      )
    }

    // Validasi tiap record.
    for (const record of records) {
      const studentId = Number(record.student_id)
      const status = String(record.status)
      if (!studentId || Number.isNaN(studentId)) {
        return NextResponse.json(
          { error: "ID siswa tidak valid" },
          { status: 400 },
        )
      }
      if (!VALID_STATUSES.includes(status)) {
        return NextResponse.json(
          { error: `Status tidak valid untuk siswa ${studentId}` },
          { status: 400 },
        )
      }
    }

    // 1. Pastikan kegiatan ada & tidak dihapus.
    const activityResult = await client.query(
      `SELECT id, is_all_classes FROM activities
       WHERE id = $1 AND deleted_at IS NULL`,
      [activityId],
    )
    if (!activityResult.rows[0]) {
      return NextResponse.json(
        { error: "Kegiatan tidak ditemukan" },
        { status: 404 },
      )
    }
    const isAllClasses = Boolean(activityResult.rows[0].is_all_classes)

    // 2. Validasi wali kelas: jika kegiatan tidak untuk semua kelas,
    //    pastikan classroom_id ada di activity_classrooms DAN ada guru wali.
    if (!isAllClasses) {
      const ac = await client.query(
        `SELECT 1 FROM activity_classrooms
         WHERE activity_id = $1 AND classroom_id = $2
         LIMIT 1`,
        [activityId, classroomId],
      )
      if (!ac.rowCount) {
        return NextResponse.json(
          { error: "Kelas ini tidak terkait dengan kegiatan" },
          { status: 403 },
        )
      }
    }

    const waliResult = await client.query(
      `SELECT t.id, t.nama
       FROM teachers t
       JOIN classrooms c ON c.teacher_id = t.id AND c.deleted_at IS NULL
       WHERE c.id = $1 AND t.deleted_at IS NULL
       LIMIT 1`,
      [classroomId],
    )
    if (!waliResult.rows[0]) {
      return NextResponse.json(
        { error: "Anda bukan wali kelas untuk kelas ini" },
        { status: 403 },
      )
    }

    // 3. Validasi siswa: pastikan semua student_id adalah anggota classroom_id.
    const studentIds = records.map((r) => Number(r.student_id))
    const studentCheck = await client.query(
      `SELECT id FROM students
       WHERE classroom_id = $1
         AND deleted_at IS NULL
         AND id = ANY($2::bigint[])`,
      [classroomId, studentIds],
    )
    if (studentCheck.rowCount !== studentIds.length) {
      return NextResponse.json(
        { error: "Ada siswa yang bukan anggota kelas ini" },
        { status: 400 },
      )
    }

    await client.query("BEGIN")

    // 4. Hapus foto siswa yang berubah dari Hadir → Tidak Hadir.
    const toCleanup = await client.query(
      `SELECT student_id, photo_url FROM activity_attendance
       WHERE activity_id = $1 AND student_id = ANY($2) AND status = 'Hadir'
         AND photo_url IS NOT NULL`,
      [activityId, studentIds],
    )

    // 5. Upsert kehadiran (batch).
    const statuses = records.map((r) => String(r.status))
    const result = await client.query(
      `INSERT INTO activity_attendance (activity_id, student_id, status)
       SELECT $1, u.student_id, u.status
       FROM unnest($2::bigint[], $3::text[]) AS u(student_id, status)
       ON CONFLICT (activity_id, student_id)
       DO UPDATE SET status = EXCLUDED.status, updated_at = now()
       RETURNING (xmax = 0) AS was_inserted`,
      [activityId, studentIds, statuses],
    )

    let inserted = 0
    for (const row of result.rows) {
      if (row.was_inserted) inserted += 1
    }
    const updated = records.length - inserted

    await client.query("COMMIT")

    // Hapus foto di disk (best-effort, di luar transaksi).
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
      wali: waliResult.rows[0].nama,
    })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error saving guru activity attendance:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan kehadiran" },
      { status: 500 },
    )
  } finally {
    client.release()
  }
}
