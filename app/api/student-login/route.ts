import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { getHolidayInfo } from "@/lib/server/holidays"
import { getAttendanceDayStatus } from "@/lib/server/attendance-status"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const nis = String(body.nis || "").trim()

    if (!nis) {
      return NextResponse.json({ error: "NIS wajib diisi" }, { status: 400 })
    }

    const studentResult = await pool.query(
      `
        SELECT
          s.id,
          s.name,
          s.nis,
          s.nisn,
          s.pob,
          to_char(s.dob, 'YYYY-MM-DD') AS dob,
          s.gender,
          s.agama,
          s.address,
          s.phone,
          s.photo,
          s.classroom_id,
          s.is_chief,
          COALESCE(
            s.organization_role,
            CASE WHEN s.is_chief THEN 'sekretaris' ELSE 'none' END
          ) AS organization_role,
          COALESCE(c.name, '-') AS classroom,
          COALESCE(t.nama, '-') AS homeroom
        FROM students s
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        LEFT JOIN teachers t ON t.id = c.teacher_id AND t.deleted_at IS NULL
        WHERE s.nis = $1
          AND s.deleted_at IS NULL
          AND (s.status = 'aktif' OR s.status IS NULL)
        LIMIT 1
      `,
      [nis]
    )

    const student = studentResult.rows[0]

    if (!student) {
      return NextResponse.json(
        { error: "NIS tidak ditemukan atau siswa tidak aktif" },
        { status: 404 }
      )
    }

    const today = getJakartaDate()
    const monthStart = `${today.slice(0, 7)}-01`

    const [todayAttendance, monthlySummary, settings, holidayInfo] =
      await Promise.all([
        pool.query(
          `
          SELECT
            id,
            status,
            date,
            late_minutes,
            latitude,
            longitude,
            CASE
              WHEN date::time <> time '00:00' THEN to_char(date + interval '7 hours', 'HH24:MI')
              ELSE to_char(COALESCE(updated_at, created_at) + interval '7 hours', 'HH24:MI')
            END AS attendance_time,
            (created_at AT TIME ZONE 'UTC') AS created_at,
            (updated_at AT TIME ZONE 'UTC') AS updated_at
          FROM attendance
          WHERE student_id = $1
            AND (date + interval '7 hours')::date = $2::date
            AND deleted_at IS NULL
          ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
          LIMIT 1
        `,
          [student.id, today]
        ),
        pool.query(
          `
          SELECT lower(status) AS status, count(*)::int AS total
          FROM attendance
          WHERE student_id = $1
            AND (date + interval '7 hours')::date >= $2::date
            AND (date + interval '7 hours')::date <= $3::date
            AND deleted_at IS NULL
          GROUP BY lower(status)
        `,
          [student.id, monthStart, today]
        ),
        pool.query(
          `
          SELECT
            id, latitude, longitude, radius, is_gps_active, start_time,
            end_time, deadline_time, is_holiday_block_enabled
          FROM attendance_settings
          WHERE deleted_at IS NULL
          ORDER BY id ASC
          LIMIT 1
        `
        ),
        getHolidayInfo(today),
      ])

    const attendanceControl = await getAttendanceDayStatus(today, {
      holidayInfo,
    })

    return NextResponse.json({
      student,
      today,
      attendance: todayAttendance.rows[0] ?? null,
      summary: normalizeSummary(monthlySummary.rows),
      settings: settings.rows[0] ?? null,
      holiday: holidayInfo,
      attendance_control: attendanceControl,
    })
  } catch (error) {
    console.error("Error logging student in:", error)
    return NextResponse.json(
      { error: "Gagal memuat data siswa" },
      { status: 500 }
    )
  }
}

function normalizeSummary(rows: { status: string | null; total: number }[]) {
  const summary = { hadir: 0, sakit: 0, izin: 0, alfa: 0 }

  for (const row of rows) {
    const key = row.status as keyof typeof summary
    if (key in summary) summary[key] = Number(row.total)
  }

  return summary
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}
