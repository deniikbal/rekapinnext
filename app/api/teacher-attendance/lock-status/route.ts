import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getHolidayInfo } from "@/lib/server/holidays"

// GET /api/teacher-attendance/lock-status?classroom_id=X
// Return apakah rekap guru di kelas ini sedang dikunci karena ada
// rekap pending (guru terjadwal di hari kerja tertentu, tapi belum ada
// rekap absen) untuk rentang 1 Agt – 4 Sept 2026 (dapat dikonfigurasi
// via env SCHEDULE_LOCK_START / SCHEDULE_LOCK_END).
//
// Skema lock PER KELAS: hanya blokir kalau kelas ini punya pending.
// Kelas lain tetap bebas input.
//
// Hari libur / akhir pekan di-skip dari perhitungan pending.
const LOCK_START = process.env.SCHEDULE_LOCK_START || "2026-08-01"
const LOCK_END = process.env.SCHEDULE_LOCK_END || "2026-09-04"

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams
    const classroomId = Number(sp.get("classroom_id"))
    if (!classroomId) {
      return NextResponse.json(
        { error: "classroom_id wajib diisi" },
        { status: 400 }
      )
    }

    // Pending = teacher_schedules untuk kelas X pada hari kerja di
    // rentang LOCK_START..LOCK_END yang TIDAK punya teacher_attendances
    // di tanggal tsb. Hari libur di-skip.
    const days = (
      await pool.query<{ date: string; dow: number }>(
        `SELECT to_char(d, 'YYYY-MM-DD') AS date, extract(dow from d)::int AS dow
         FROM generate_series($1::date, $2::date, '1 day'::interval) d`,
        [LOCK_START, LOCK_END]
      )
    ).rows

    let pendingCount = 0
    const pendingDetails: { date: string; teacher_name: string; subject: string }[] = []

    for (const { date, dow } of days) {
      // Skip Minggu (0) & Sabtu (6)
      if (dow === 0 || dow === 6) continue
      // Skip hari libur
      const holiday = await getHolidayInfo(date)
      if (holiday.isHoliday) continue

      // Hari kerja (Senin=1..Jumat=5) cocokkan ke day_of_week jadwal
      const result = await pool.query<{
        teacher_id: string
        teacher_name: string
        subject: string
      }>(
        `SELECT ts.teacher_id, t.nama AS teacher_name, ts.subject
         FROM teacher_schedules ts
         JOIN teachers t ON t.id = ts.teacher_id AND t.deleted_at IS NULL
         WHERE ts.classroom_id = $1
           AND ts.day_of_week = $2
           AND ts.deleted_at IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM teacher_attendances ta
             WHERE ta.classroom_id = ts.classroom_id
               AND ta.teacher_id = ts.teacher_id
               AND ta.date = $3::date
               AND ta.deleted_at IS NULL
           )`,
        [classroomId, dow, date]
      )

      for (const row of result.rows) {
        pendingCount++
        if (pendingDetails.length < 50) {
          pendingDetails.push({
            date,
            teacher_name: row.teacher_name,
            subject: row.subject || "",
          })
        }
      }
    }

    return NextResponse.json({
      locked: pendingCount > 0,
      pendingCount,
      range: { start: LOCK_START, end: LOCK_END },
      details: pendingDetails,
    })
  } catch (error) {
    console.error("Error checking lock status:", error)
    return NextResponse.json(
      { error: "Gagal memeriksa status lock" },
      { status: 500 }
    )
  }
}
