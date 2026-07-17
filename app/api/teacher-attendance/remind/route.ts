import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

function getDayOfWeek(dateStr: string): number {
  const d = new Date(dateStr + "T00:00:00+07:00")
  const day = d.getDay()
  return day === 0 ? 7 : day
}

function formatIdDate(dateStr: string) {
  return new Date(dateStr + "T00:00:00+07:00").toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const date = String(body.date || getJakartaDate())
    const dayOfWeek = getDayOfWeek(date)

    if (dayOfWeek > 5) {
      return NextResponse.json({
        success: true,
        message: "Hari ini weekend, tidak ada jadwal guru.",
        sent: 0,
      })
    }

    // Find scheduled teachers without attendance (filled by sekretaris)
    const missing = await pool.query(
      `
      SELECT
        ts.teacher_id,
        t.nama AS teacher_name,
        c.id AS classroom_id,
        c.name AS classroom_name,
        c.wa_group_id
      FROM teacher_schedules ts
      JOIN teachers t ON t.id = ts.teacher_id AND t.deleted_at IS NULL
      JOIN classrooms c ON c.id = ts.classroom_id AND c.deleted_at IS NULL
      LEFT JOIN teacher_attendances ta
        ON ta.teacher_id = ts.teacher_id
        AND ta.classroom_id = ts.classroom_id
        AND ta.date = $1::date
        AND ta.deleted_at IS NULL
      WHERE ts.day_of_week = $2
        AND ts.deleted_at IS NULL
        AND ta.id IS NULL
      ORDER BY c.name ASC, t.nama ASC
      `,
      [date, dayOfWeek]
    )

    if (missing.rows.length === 0) {
      return NextResponse.json({
        success: true,
        message: "Semua rekap kehadiran guru hari ini sudah diisi.",
        sent: 0,
      })
    }

    // Group missing entries by classroom (WA group) so each class gets a relevant message
    type MissingRow = {
      teacher_id: string
      teacher_name: string
      classroom_id: number
      classroom_name: string
      wa_group_id: string | null
    }

    const byClassroom = new Map<
      number,
      {
        classroom_name: string
        wa_group_id: string | null
        teachers: string[]
      }
    >()

    for (const row of missing.rows as MissingRow[]) {
      let g = byClassroom.get(row.classroom_id)
      if (!g) {
        g = {
          classroom_name: row.classroom_name,
          wa_group_id: row.wa_group_id,
          teachers: [],
        }
        byClassroom.set(row.classroom_id, g)
      }
      g.teachers.push(row.teacher_name)
    }

    const dateLabel = formatIdDate(date)
    let sentCount = 0
    const sentTo = new Set<string>()

    for (const [, cls] of byClassroom) {
      if (!cls.wa_group_id || sentTo.has(cls.wa_group_id)) continue

      const lines = [
        "*Pengingat Rekap Kehadiran Guru*",
        `📅 ${dateLabel}`,
        `🏫 Kelas ${cls.classroom_name}`,
        "",
        "Mohon sekretaris kelas segera mengisi rekap kehadiran guru berikut:",
        ...cls.teachers.map((name, i) => `${i + 1}. ${name}`),
        "",
        "Isi melalui menu Sekretaris di aplikasi.",
      ]

      try {
        await sendWhatsAppMessage(lines.join("\n"), cls.wa_group_id)
        sentTo.add(cls.wa_group_id)
        sentCount++
      } catch {
        // Continue to next target
      }
    }

    return NextResponse.json({
      success: true,
      message: `Pengingat terkirim ke ${sentCount} kelas. ${missing.rows.length} guru belum direkap di ${byClassroom.size} kelas.`,
      sent: sentCount,
      missing_count: missing.rows.length,
      classroom_count: byClassroom.size,
    })
  } catch (error) {
    console.error("Error sending teacher reminder:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal mengirim pengingat",
      },
      { status: 500 }
    )
  }
}
