import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

type AttendanceHistoryRow = {
  id: number
  status: string | null
  date: string
  late_minutes: number | null
  attendance_time: string | null
  photo_url: string | null
  created_at: string | null
  updated_at: string | null
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const studentId = Number(searchParams.get("student_id"))
    const month = searchParams.get("month") || getJakartaMonth()

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json(
        { error: "Format bulan tidak valid" },
        { status: 400 }
      )
    }

    const monthStart = `${month}-01`

    const student = await pool.query(
      `
        SELECT id
        FROM students
        WHERE id = $1
          AND deleted_at IS NULL
          AND (status = 'aktif' OR status IS NULL)
        LIMIT 1
      `,
      [studentId]
    )

    if (!student.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan atau tidak aktif" },
        { status: 404 }
      )
    }

    const history = await pool.query<AttendanceHistoryRow>(
      `
        SELECT
          id,
          status,
          to_char((date + interval '7 hours')::date, 'YYYY-MM-DD') AS date,
          late_minutes,
          photo_url,
          CASE
            WHEN date::time <> time '00:00' THEN to_char(date + interval '7 hours', 'HH24:MI')
            ELSE to_char(COALESCE(updated_at, created_at) + interval '7 hours', 'HH24:MI')
          END AS attendance_time,
          (created_at AT TIME ZONE 'UTC') AS created_at,
          (updated_at AT TIME ZONE 'UTC') AS updated_at
        FROM attendance
        WHERE student_id = $1
          AND (date + interval '7 hours')::date >= $2::date
          AND (date + interval '7 hours')::date < ($2::date + interval '1 month')::date
          AND deleted_at IS NULL
        ORDER BY (date + interval '7 hours')::date DESC, updated_at DESC NULLS LAST, created_at DESC NULLS LAST
      `,
      [studentId, monthStart]
    )

    return NextResponse.json({
      month,
      summary: normalizeSummary(history.rows),
      holidays: await getMonthHolidays(month),
      history: history.rows.map((row) => ({
        id: row.id,
        status: normalizeStatus(row.status),
        date: row.date,
        late_minutes: row.late_minutes,
        attendance_time: row.attendance_time,
        photo_url: row.photo_url,
        created_at: row.created_at,
        updated_at: row.updated_at,
      })),
    })
  } catch (error) {
    console.error("Error fetching student history:", error)
    return NextResponse.json(
      { error: "Gagal memuat riwayat absensi" },
      { status: 500 }
    )
  }
}

function normalizeSummary(rows: AttendanceHistoryRow[]) {
  const summary = { hadir: 0, sakit: 0, izin: 0, alfa: 0 }

  for (const row of rows) {
    const status = String(row.status || "").toLowerCase()
    if (status === "hadir") summary.hadir += 1
    if (status === "sakit") summary.sakit += 1
    if (status === "izin") summary.izin += 1
    if (status === "alfa") summary.alfa += 1
  }

  return summary
}

function normalizeStatus(status: string | null) {
  const value = String(status || "")
    .trim()
    .toLowerCase()
  if (value === "hadir") return "Hadir"
  if (value === "sakit") return "Sakit"
  if (value === "izin") return "Izin"
  if (value === "alfa") return "Alfa"
  if (value === "libur") return "Libur"
  return status || "Belum"
}

async function getMonthHolidays(
  month: string
): Promise<{ date: string; name: string }[]> {
  // month = "YYYY-MM" -> range 1 s/d akhir bulan (WIB)
  const [y, m] = month.split("-").map(Number)
  if (!y || !m) return []
  const start = `${month}-01`
  const endDate = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const end = `${month}-${String(endDate).padStart(2, "0")}`
  const r = await pool.query<{ holiday_date: string; name: string }>(
    `
      SELECT to_char(holiday_date, 'YYYY-MM-DD') AS holiday_date, name
      FROM national_holidays
      WHERE holiday_date BETWEEN $1::date AND $2::date
        AND is_active = true
        AND deleted_at IS NULL
      ORDER BY holiday_date ASC
    `,
    [start, end]
  )
  return r.rows.map((row) => ({ date: row.holiday_date, name: row.name }))
}

function getJakartaMonth() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).format(new Date())
}
