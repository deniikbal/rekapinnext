import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { getAttendanceDayStatus } from "@/lib/server/attendance-status"
import { getWhatsAppSettings, sendWhatsAppMessage } from "@/lib/server/whatsapp"

const DEFAULT_TARGET_GROUP = "120363429134103810@g.us"

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

function formatIndonesianDate(date: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${date}T00:00:00+07:00`))
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  const cronSecret = process.env.CRON_SECRET || process.env.CRON_SECRET_KEY
  const url = new URL(request.url)
  const keyParam = url.searchParams.get("key")

  if (!cronSecret) {
    console.error("CRON_SECRET belum dikonfigurasi")
    return NextResponse.json(
      { error: "CRON_SECRET belum dikonfigurasi" },
      { status: 500 }
    )
  }

  const isValidHeader = authHeader === `Bearer ${cronSecret}`
  const isValidParam = keyParam === cronSecret

  if (!isValidHeader && !isValidParam) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const settings = await getWhatsAppSettings()
  if (!settings?.is_automation_active) {
    return NextResponse.json(
      {
        success: false,
        error: "Otomasi absensi sedang nonaktif",
      },
      { status: 200 }
    )
  }

  try {
    const date = getJakartaDate()

    // Lewati hari tanpa absen (libur, akhir pekan, saklar global,
    // atau tanggal yang sengaja tidak dibuka form absennya)
    const dayStatus = await getAttendanceDayStatus(date, {
      includeWeekend: true,
    })
    if (!dayStatus.active) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: dayStatus.reason ?? "Absensi tidak aktif",
      })
    }

    const result = await pool.query<{
      classroom: string
      student_count: number
      attendance_count: number
    }>(
      `
        SELECT
          c.name AS classroom,
          COUNT(DISTINCT s.id)::int AS student_count,
          COUNT(DISTINCT a.student_id)::int AS attendance_count
        FROM classrooms c
        LEFT JOIN students s
          ON s.classroom_id = c.id
          AND s.deleted_at IS NULL
          AND (s.status = 'aktif' OR s.status IS NULL)
        LEFT JOIN attendance a
          ON a.student_id = s.id
          AND (a.date + interval '7 hours')::date = $1::date
          AND a.deleted_at IS NULL
        WHERE c.deleted_at IS NULL
        GROUP BY c.id, c.name
        HAVING COUNT(DISTINCT s.id) > COUNT(DISTINCT a.student_id)
        ORDER BY c.name ASC
      `,
      [date]
    )

    const rows = result.rows
    const collator = new Intl.Collator("id", { numeric: true })
    rows.sort((a, b) => collator.compare(a.classroom, b.classroom))
    const formattedDate = formatIndonesianDate(date)
    const missingCount = rows.reduce(
      (sum, row) => sum + row.student_count - row.attendance_count,
      0
    )

    if (rows.length === 0) {
      console.info(
        `[cron/remind-missing] ${date}: Semua kelas sudah absen, tidak perlu kirim pengingat`
      )
      return NextResponse.json({
        success: true,
        date,
        total_missing_classes: 0,
        total_missing_students: 0,
        message: "Semua kelas sudah absen, tidak ada pengingat dikirim",
      })
    }

    const targetGroup =
      process.env.CRON_REMIND_GROUP || settings?.target || DEFAULT_TARGET_GROUP

    const message = [
      `*🔔 Pengingat Absensi ${formattedDate}*`,
      "",
      `Kelas yang belum lengkap menginput presensi (total ${missingCount} siswa):`,
      "",
      ...rows.map(
        (row, index) =>
          `${index + 1}. ${row.classroom}: ${row.attendance_count}/${row.student_count} siswa`
      ),
      "",
      "Mohon segera ditindaklanjuti. Terima kasih.",
    ].join("\n")

    await sendWhatsAppMessage(message, targetGroup)

    console.info(
      `[cron/remind-missing] ${date}: missing=${rows.length} kelas, ${missingCount} siswa`
    )

    return NextResponse.json({
      success: true,
      date,
      total_missing_classes: rows.length,
      total_missing_students: missingCount,
    })
  } catch (error) {
    console.error("Error cron remind missing:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim pengingat absensi via cron",
      },
      { status: 500 }
    )
  }
}
