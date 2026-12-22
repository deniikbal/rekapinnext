import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { getAttendanceDayStatus } from "@/lib/server/attendance-status"
import { getWhatsAppSettings, sendWhatsAppMessage } from "@/lib/server/whatsapp"

/**
 * Cron: pengingat kelas belum absen, dikirim ke NOMOR WA WALI KELAS masing-masing.
 * Hanya kelas yang belum lengkap presensinya yang menerima pesan.
 *
 * Keamanan: `?key=${CRON_SECRET}` atau `Authorization: Bearer ${CRON_SECRET}`.
 * Uji tanpa mengirim: tambahkan `&dry=1`.
 */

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

function buildMessage(
  classroom: string,
  studentCount: number,
  attendanceCount: number,
  date: string
) {
  return [
    `🔔 Pengingat Absensi ${formatIndonesianDate(date)}`,
    "",
    `Kelas ${classroom}: ${studentCount - attendanceCount} dari ${studentCount} siswa belum menginput presensi.`,
    "",
    "Mohon segera ditindaklanjuti. Terima kasih.",
  ].join("\n")
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  const cronSecret = process.env.CRON_SECRET || process.env.CRON_SECRET_KEY
  const url = new URL(request.url)
  const keyParam = url.searchParams.get("key")
  const dryRun = url.searchParams.get("dry") === "1"

  if (!cronSecret) {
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
      { success: false, error: "Otomasi absensi sedang nonaktif" },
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
      wa_group_id: string | null
      student_count: number
      attendance_count: number
    }>(
      `
        SELECT
          c.name AS classroom,
          c.wa_group_id,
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
        GROUP BY c.id, c.name, c.wa_group_id
        HAVING COUNT(DISTINCT s.id) > COUNT(DISTINCT a.student_id)
        ORDER BY c.name ASC
      `,
      [date]
    )

    const rows = result.rows

    if (rows.length === 0) {
      return NextResponse.json({
        success: true,
        date,
        total_missing_classes: 0,
        total_missing_students: 0,
        message: "Semua kelas sudah absen, tidak ada pengingat dikirim",
      })
    }

    if (dryRun) {
      return NextResponse.json({
        success: true,
        date,
        dry_run: true,
        total_missing_classes: rows.length,
        plan: rows.map((row) => ({
          classroom: row.classroom,
          missing: row.student_count - row.attendance_count,
          target:
            row.wa_group_id || "(nomor wali kelas kosong — akan dilewati)",
        })),
      })
    }

    const collator = new Intl.Collator("id", { numeric: true })
    rows.sort((a, b) => collator.compare(a.classroom, b.classroom))

    const sent: { classroom: string; count: number }[] = []
    const skipped: { classroom: string; reason: string }[] = []

    for (const row of rows) {
      const missing = row.student_count - row.attendance_count

      if (!row.wa_group_id) {
        skipped.push({
          classroom: row.classroom,
          reason: "Nomor WA wali kelas belum diisi",
        })
        continue
      }

      if (row.wa_group_id.endsWith("@g.us")) {
        skipped.push({
          classroom: row.classroom,
          reason:
            "Nomor WA wali kelas masih berupa ID grup, bukan nomor pribadi",
        })
        continue
      }

      const message = buildMessage(
        row.classroom,
        row.student_count,
        row.attendance_count,
        date
      )

      try {
        await sendWhatsAppMessage(message, row.wa_group_id)
        sent.push({ classroom: row.classroom, count: missing })
      } catch (error) {
        skipped.push({
          classroom: row.classroom,
          reason:
            error instanceof Error
              ? error.message
              : "Gagal mengirim pesan WhatsApp",
        })
      }
    }

    console.info(
      `[cron/remind-wali] date=${date} sent=${sent.length} skipped=${skipped.length}`
    )

    return NextResponse.json({
      success: true,
      date,
      total_missing_classes: rows.length,
      total_missing_students: rows.reduce(
        (sum, row) => sum + (row.student_count - row.attendance_count),
        0
      ),
      sent,
      skipped,
    })
  } catch (error) {
    console.error("Error cron remind-wali:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim pengingat ke wali kelas",
      },
      { status: 500 }
    )
  }
}
