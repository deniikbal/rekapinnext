import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getWhatsAppSettings, sendWhatsAppMessage } from "@/lib/server/whatsapp"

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
  nama_sakit: string[]
  nama_izin: string[]
  nama_alfa: string[]
  nama_belum_absen: string[]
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
    `🟡 Sakit: ${counts.sakit} siswa${counts.nama_sakit.length > 0 ? "\n" + counts.nama_sakit.map((name, i) => `  ${i + 1}. ${name}`).join("\n") : ""}`,
    `🔵 Izin: ${counts.izin} siswa${counts.nama_izin.length > 0 ? "\n" + counts.nama_izin.map((name, i) => `  ${i + 1}. ${name}`).join("\n") : ""}`,
    `🔴 Alfa: ${counts.alfa} siswa${counts.nama_alfa.length > 0 ? "\n" + counts.nama_alfa.map((name, i) => `  ${i + 1}. ${name}`).join("\n") : ""}`,
    `⏳ Belum Absen: ${counts.belum_absen} siswa${counts.nama_belum_absen.length > 0 ? "\n" + counts.nama_belum_absen.map((name, i) => `  ${i + 1}. ${name}`).join("\n") : ""}`,
    "",
    `*Total: ${counts.total} siswa*`,
    "",
    "Mohon ditindaklanjuti.",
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

export async function GET(request: NextRequest) {
  try {
    // 1. Verify secret key
    const searchParams = request.nextUrl.searchParams
    const key = searchParams.get("key")

    if (key !== process.env.CRON_SECRET_KEY) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // 2. Check if automation is active
    const settings = await getWhatsAppSettings()

    if (!settings?.is_automation_active) {
      return NextResponse.json(
        { error: "Otomasi laporan harian sedang nonaktif", success: false },
        { status: 200 }
      )
    }

    // 3. Send daily report to ALL classrooms with WA numbers
    const date = getJakartaDate()

    const result = await pool.query<AttendanceCounts>(
      `
        SELECT
          c.id AS classroom_id,
          c.name AS classroom,
          c.wa_group_id,
          COUNT(s.id)::int AS total,
          COUNT(a.student_id)::int AS sudah_absen,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'hadir' THEN 1 ELSE 0 END), 0)::int AS hadir,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'sakit' THEN 1 ELSE 0 END), 0)::int AS sakit,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'izin' THEN 1 ELSE 0 END), 0)::int AS izin,
          COALESCE(SUM(CASE WHEN LOWER(a.status) = 'alfa' THEN 1 ELSE 0 END), 0)::int AS alfa,
          COUNT(s.id) - COUNT(a.student_id) AS belum_absen,
          COALESCE(array_agg(s.name ORDER BY s.name) FILTER (WHERE LOWER(a.status) = 'sakit'), '{}') AS nama_sakit,
          COALESCE(array_agg(s.name ORDER BY s.name) FILTER (WHERE LOWER(a.status) = 'izin'), '{}') AS nama_izin,
          COALESCE(array_agg(s.name ORDER BY s.name) FILTER (WHERE LOWER(a.status) = 'alfa'), '{}') AS nama_alfa,
          COALESCE(array_agg(s.name ORDER BY s.name) FILTER (WHERE a.student_id IS NULL), '{}') AS nama_belum_absen
        FROM classrooms c
        INNER JOIN students s
          ON s.classroom_id = c.id
          AND s.deleted_at IS NULL
          AND s.status = 'aktif'
        LEFT JOIN LATERAL (
          SELECT a2.student_id, a2.status
          FROM attendance a2
          WHERE a2.student_id = s.id
            AND (a2.date + interval '7 hours')::date = $1::date
            AND a2.deleted_at IS NULL
          ORDER BY a2.updated_at DESC NULLS LAST, a2.created_at DESC NULLS LAST
          LIMIT 1
        ) a ON true
        WHERE c.deleted_at IS NULL
          AND c.wa_group_id IS NOT NULL
          AND c.wa_group_id != ''
        GROUP BY c.id, c.name, c.wa_group_id
        ORDER BY c.name ASC
      `,
      [date]
    )

    if (result.rows.length === 0) {
      return NextResponse.json(
        {
          success: true,
          date,
          message: "Tidak ada kelas dengan nomor WA wali kelas yang terisi",
          sent: [],
          skipped: [],
        },
        { status: 200 }
      )
    }

    const sent: Array<{ classroom: string; count: number }> = []
    const skipped: Array<{
      classroom: string
      count: number
      reason: string
    }> = []

    for (const row of result.rows) {
      // Skip if WA format is a group JID, only send to personal numbers
      if (row.wa_group_id?.endsWith("@g.us")) {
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
        await sendWhatsAppMessage(message, row.wa_group_id!)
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

    return NextResponse.json({
      success: true,
      date,
      total_classrooms: result.rows.length,
      is_automation_active: true,
      sent,
      skipped,
    })
  } catch (error) {
    console.error("Error in cron daily report:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Gagal menjalankan cron laporan harian",
      },
      { status: 500 }
    )
  }
}
