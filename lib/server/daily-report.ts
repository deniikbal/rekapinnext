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

export type SendReportResult = {
  success: boolean
  status: number
  data: {
    date: string
    test_mode: boolean
    total_classrooms: number
    sent: Array<{ classroom: string; count: number }>
    skipped: Array<{ classroom: string; count: number; reason: string }>
    error?: string
  }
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

export function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

export type SendDailyReportOptions = {
  date?: string
  classroomId?: number | null
  testMode?: boolean
}

/**
 * Mengirim laporan absensi harian ke WhatsApp wali kelas / nomor test.
 * Logika ini dipakai bersama oleh route POST (UI) dan route GET (cron).
 */
export async function sendDailyReport(
  options: SendDailyReportOptions = {}
): Promise<SendReportResult> {
  const date = options.date || getJakartaDate()
  const classroomId = options.classroomId ?? null
  const testMode = Boolean(options.testMode)

  let query: string
  let params: unknown[]

  if (classroomId) {
    query = `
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
        COUNT(s.id) - COUNT(a.student_id)::int AS belum_absen,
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
      GROUP BY c.id, c.name, c.wa_group_id
      ORDER BY c.name ASC
    `
    params = [date]
  }

  const result = await pool.query<AttendanceCounts>(query, params)

  if (result.rows.length === 0) {
    return {
      success: false,
      status: 400,
      data: {
        date,
        test_mode: testMode,
        total_classrooms: 0,
        sent: [],
        skipped: [],
        error: classroomId
          ? "Kelas tidak ditemukan atau tidak memiliki siswa aktif"
          : "Tidak ada data kelas ditemukan",
      },
    }
  }

  const sent: Array<{ classroom: string; count: number }> = []
  const skipped: Array<{
    classroom: string
    count: number
    reason: string
  }> = []

  let testTarget: string | null = null
  if (testMode) {
    const settings = await getWhatsAppSettings()
    testTarget = settings?.target || null
    if (!testTarget) {
      return {
        success: false,
        status: 400,
        data: {
          date,
          test_mode: testMode,
          total_classrooms: result.rows.length,
          sent,
          skipped,
          error:
            "Nomor target test belum dikonfigurasi. Silakan isi di menu WhatsApp Configuration > Automation > Nomor Target Test.",
        },
      }
    }
  }

  for (const row of result.rows) {
    if (!testMode) {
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
    }

    const message = buildReportMessage(row.classroom, row, date)
    const destination = testMode ? testTarget! : row.wa_group_id!

    try {
      await sendWhatsAppMessage(message, destination)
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
    return {
      success: false,
      status: 400,
      data: {
        date,
        test_mode: testMode,
        total_classrooms: result.rows.length,
        sent,
        skipped,
        error: "Tidak ada laporan terkirim",
      },
    }
  }

  return {
    success: true,
    status: 200,
    data: {
      date,
      test_mode: testMode,
      total_classrooms: result.rows.length,
      sent,
      skipped,
    },
  }
}
