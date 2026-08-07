import { pool } from "@/lib/server/db"
import { getWhatsAppSettings, sendWhatsAppMessage } from "@/lib/server/whatsapp"

const DEFAULT_SEKRETARIS_GROUP = "120363429134103810@g.us"

type MissingTeacherRow = {
  classroom_id: number
  classroom_name: string
  teacher_id: string
  teacher_name: string
  subject: string | null
}

type MissingTeacherDetail = {
  classroom_id: number
  classroom_name: string
  teachers: {
    teacher_id: string
    teacher_name: string
    subject: string | null
  }[]
}

export type SendTeacherRecapResult = {
  success: boolean
  status: number
  data: {
    date: string
    test_mode: boolean
    total_classrooms: number
    total_missing: number
    sent: boolean
    skipped: boolean
    reason?: string
    message?: string
  }
}

export function getJakartaDate() {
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

export function getDayOfWeekFromDate(date: string) {
  const [year, month, day] = date.split("-").map(Number)
  const jsDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return jsDay === 0 ? 7 : jsDay
}

export function getSecretaryGroup(
  settings: Awaited<ReturnType<typeof getWhatsAppSettings>>
) {
  return (
    settings?.secretary_group ||
    process.env.CRON_SEKRETARIS_GROUP ||
    DEFAULT_SEKRETARIS_GROUP
  )
}

function buildRecapMessage(
  date: string,
  classrooms: MissingTeacherDetail[],
  totalMissing: number
) {
  const title = `*Rekap Kehadiran Guru*`
  const dateLine = formatIndonesianDate(date)

  if (classrooms.length === 0) {
    return [
      title,
      dateLine,
      "",
      "✅ Semua kelas sudah melaporkan kehadiran guru.",
      "",
      "Tidak ada kelas yang belum absen.",
    ].join("\n")
  }

  const lines = [
    title,
    dateLine,
    "",
    `Kelas belum melapor (total ${totalMissing} guru belum direkap):`,
    "",
    ...classrooms.map(
      (cls, index) =>
        `${index + 1}. ${cls.classroom_name}: ${cls.teachers.length} guru belum absen`
    ),
    "",
    "Mohon ditindaklanjuti. Terima kasih.",
  ]

  return lines.join("\n")
}

async function fetchMissingClassrooms(date: string) {
  const dayOfWeek = getDayOfWeekFromDate(date)

  const result = await pool.query<MissingTeacherRow>(
    `
      SELECT
        ts.classroom_id,
        c.name AS classroom_name,
        ts.teacher_id,
        t.nama AS teacher_name,
        ts.subject
      FROM teacher_schedules ts
      JOIN classrooms c ON c.id = ts.classroom_id AND c.deleted_at IS NULL
      JOIN teachers t ON t.id = ts.teacher_id AND t.deleted_at IS NULL
      LEFT JOIN teacher_attendances ta
        ON ta.teacher_id = ts.teacher_id
        AND ta.classroom_id = ts.classroom_id
        AND ta.date = $1::date
        AND ta.deleted_at IS NULL
      WHERE ts.day_of_week = $2
        AND ts.deleted_at IS NULL
        AND ta.id IS NULL
      ORDER BY c.name ASC, ts.sort_order ASC, t.nama ASC
    `,
    [date, dayOfWeek]
  )

  const classroomMap = new Map<number, MissingTeacherDetail>()
  for (const row of result.rows) {
    if (!classroomMap.has(row.classroom_id)) {
      classroomMap.set(row.classroom_id, {
        classroom_id: row.classroom_id,
        classroom_name: row.classroom_name,
        teachers: [],
      })
    }
    classroomMap.get(row.classroom_id)!.teachers.push({
      teacher_id: row.teacher_id,
      teacher_name: row.teacher_name,
      subject: row.subject || null,
    })
  }

  const classrooms = Array.from(classroomMap.values())
  const collator = new Intl.Collator("id", { numeric: true })
  classrooms.sort((a, b) =>
    collator.compare(a.classroom_name, b.classroom_name)
  )

  return classrooms
}

export type SendTeacherRecapOptions = {
  date?: string
  testMode?: boolean
}

/**
 * Mengirim rekap kehadiran guru harian ke group sekretaris.
 * Logika ini dipakai bersama oleh route POST (UI) dan route GET (cron).
 */
export async function sendTeacherRecap(
  options: SendTeacherRecapOptions = {}
): Promise<SendTeacherRecapResult> {
  const date = options.date || getJakartaDate()
  const testMode = Boolean(options.testMode)

  const classrooms = await fetchMissingClassrooms(date)
  const totalMissing = classrooms.reduce(
    (sum, cls) => sum + cls.teachers.length,
    0
  )

  let target: string
  if (testMode) {
    const settings = await getWhatsAppSettings()
    target = settings?.target || ""
    if (!target) {
      return {
        success: false,
        status: 400,
        data: {
          date,
          test_mode: testMode,
          total_classrooms: classrooms.length,
          total_missing: totalMissing,
          sent: false,
          skipped: false,
          reason:
            "Nomor target test belum dikonfigurasi. Silakan isi di menu WhatsApp Configuration > Automation > Nomor Target Test.",
        },
      }
    }
  } else {
    const settings = await getWhatsAppSettings()
    target = getSecretaryGroup(settings)
  }

  const message = buildRecapMessage(date, classrooms, totalMissing)

  try {
    await sendWhatsAppMessage(message, target)
  } catch (error) {
    return {
      success: false,
      status: 500,
      data: {
        date,
        test_mode: testMode,
        total_classrooms: classrooms.length,
        total_missing: totalMissing,
        sent: false,
        skipped: false,
        reason:
          error instanceof Error
            ? error.message
            : "Gagal mengirim pesan WhatsApp",
      },
    }
  }

  return {
    success: true,
    status: 200,
    data: {
      date,
      test_mode: testMode,
      total_classrooms: classrooms.length,
      total_missing: totalMissing,
      sent: true,
      skipped: false,
      message,
    },
  }
}
