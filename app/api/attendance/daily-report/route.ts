import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

type AttendanceCounts = {
  classroom_id: number
  classroom: string
  wa_group_id: string | null
  hadir: number
  sakit: number
  izin: number
  alfa: number
  belum_absen: number
  total: number
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${value}T00:00:00+07:00`))
}

function buildReportMessage(
  classroom: string,
  counts: AttendanceCounts,
  date: string
) {
  const lines = [
    `*Rekap Absensi Kelas ${classroom}*`,
    `📅 ${formatDate(date)}`,
    "",
    `✅ Hadir: ${counts.hadir} siswa`,
    `🟡 Sakit: ${counts.sakit} siswa`,
    `🔵 Izin: ${counts.izin} siswa`,
    `🔴 Alfa: ${counts.alfa} siswa`,
    `⏳ Belum Absen: ${counts.belum_absen} siswa`,
    "",
    `*Total: ${counts.total} siswa*`,
    "",
    "Mohon ditindaklanjuti untuk siswa yang belum absen.",
  ]

  return lines.join("\n")
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const date = String(body.date || getJakartaDate())
    const classroomId = body.classroom_id ? Number(body.classroom_id) : null

    // Query attendance counts per classroom
    let query: string
    let params: unknown[]

    if (classroomId) {
      query = `
        SELECT
          c.id AS classroom_id,
          c.name AS classroom,
          c.wa_group_id,
          COUNT(s.id)::int AS total,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'hadir' THEN 1 ELSE 0 END), 0)::int AS hadir,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'sakit' THEN 1 ELSE 0 END), 0)::int AS sakit,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'izin' THEN 1 ELSE 0 END), 0)::int AS izin,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'alfa' THEN 1 ELSE 0 END), 0)::int AS alfa,
          COALESCE(SUM(CASE WHEN a.id IS NULL OR a.deleted_at IS NOT NULL THEN 1 ELSE 0 END), 0)::int AS belum_absen
        FROM classrooms c
        INNER JOIN students s
          ON s.classroom_id = c.id
          AND s.deleted_at IS NULL
          AND s.status = 'aktif'
        LEFT JOIN attendance a
          ON a.student_id = s.id
          AND (a.date + interval '7 hours')::date = $1::date
          AND a.deleted_at IS NULL
        WHERE c.id = $2
          AND c.deleted_at IS NULL
        GROUP BY c.id, c.name, c.wa_group_id
        ORDER BY c.name ASC
      `
      params = [date, classroomId]
    } else {
      query = `
        SELECT
          c.id AS classroom_id,
          c.name AS classroom,
          c.wa_group_id,
          COUNT(s.id)::int AS total,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'hadir' THEN 1 ELSE 0 END), 0)::int AS hadir,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'sakit' THEN 1 ELSE 0 END), 0)::int AS sakit,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'izin' THEN 1 ELSE 0 END), 0)::int AS izin,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'alfa' THEN 1 ELSE 0 END), 0)::int AS alfa,
          COALESCE(SUM(CASE WHEN a.id IS NULL OR a.deleted_at IS NOT NULL THEN 1 ELSE 0 END), 0)::int AS belum_absen
        FROM classrooms c
        INNER JOIN students s
          ON s.classroom_id = c.id
          AND s.deleted_at IS NULL
          AND s.status = 'aktif'
        LEFT JOIN attendance a
          ON a.student_id = s.id
          AND (a.date + interval '7 hours')::date = $1::date
          AND a.deleted_at IS NULL
        WHERE c.deleted_at IS NULL
        GROUP BY c.id, c.name, c.wa_group_id
        ORDER BY c.name ASC
      `
      params = [date]
    }

    const result = await pool.query<AttendanceCounts>(query, params)

    if (result.rows.length === 0) {
      return NextResponse.json(
        {
          error: classroomId
            ? "Kelas tidak ditemukan atau tidak memiliki siswa aktif"
            : "Tidak ada data kelas ditemukan",
        },
        { status: 400 }
      )
    }

    const sent: Array<{ classroom: string; count: number }> = []
    const skipped: Array<{
      classroom: string
      count: number
      reason: string
    }> = []

    for (const row of result.rows) {
      if (!row.wa_group_id) {
        skipped.push({
          classroom: row.classroom,
          count: row.total,
          reason: "Nomor WA wali kelas belum diisi",
        })
        continue
      }

      // Skip if WA format is a group JID (ends with @g.us)
      if (row.wa_group_id.endsWith("@g.us")) {
        skipped.push({
          classroom: row.classroom,
          count: row.total,
          reason:
            "Nomor WA wali kelas masih berupa ID grup, bukan nomor pribadi",
        })
        continue
      }

      const message = buildReportMessage(row.classroom, row, date)

      try {
        await sendWhatsAppMessage(message, row.wa_group_id)
        sent.push({ classroom: row.classroom, count: row.total })
      } catch (error) {
        skipped.push({
          classroom: row.classroom,
          count: row.total,
          reason:
            error instanceof Error
              ? error.message
              : "Gagal mengirim pesan WhatsApp",
        })
      }
    }

    if (sent.length === 0 && skipped.length > 0) {
      return NextResponse.json(
        {
          error: "Tidak ada laporan terkirim",
          sent,
          skipped,
        },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      date,
      total_classrooms: result.rows.length,
      sent,
      skipped,
    })
  } catch (error) {
    console.error("Error sending daily report:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim laporan harian",
      },
      { status: 500 }
    )
  }
}
