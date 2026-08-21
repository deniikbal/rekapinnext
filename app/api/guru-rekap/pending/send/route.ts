import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getWhatsAppSettings, sendWhatsAppMessage } from "@/lib/server/whatsapp"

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
    const date = String(body.date || "").trim()

    if (!date) {
      return NextResponse.json(
        { error: "Parameter date wajib diisi" },
        { status: 400 }
      )
    }

    const settings = await getWhatsAppSettings()
    if (!settings?.secretary_group) {
      return NextResponse.json(
        {
          error:
            "Grup WhatsApp sekretaris belum dikonfigurasi. Atur di Pengaturan WhatsApp.",
        },
        { status: 400 }
      )
    }

    const dayOfWeek = getDayOfWeek(date)

    // Find scheduled teachers without attendance for that date
    const missing = await pool.query(
      `
      SELECT
        ts.teacher_id,
        t.nama AS teacher_name,
        c.id AS classroom_id,
        c.name AS classroom_name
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
        message: `Tidak ada guru yang belum diabsen pada ${formatIdDate(date)}.`,
        sent: false,
        pending_count: 0,
      })
    }

    // Group missing by classroom so the message is a per-class recap
    type MissingRow = {
      classroom_id: number
      classroom_name: string
    }

    const byClassroom = new Map<
      number,
      { classroom_name: string; count: number }
    >()

    for (const row of missing.rows as MissingRow[]) {
      let g = byClassroom.get(row.classroom_id)
      if (!g) {
        g = { classroom_name: row.classroom_name, count: 0 }
        byClassroom.set(row.classroom_id, g)
      }
      g.count++
    }

    const dateLabel = formatIdDate(date)
    const lines = [
      "*Rekap Guru Belum Absen*",
      `📅 ${dateLabel}`,
      "",
      `Total ${missing.rows.length} guru belum direkap dari ${byClassroom.size} kelas:`,
      "",
    ]

    for (const [, cls] of byClassroom) {
      lines.push(`🏫 ${cls.classroom_name}: ${cls.count} guru belum absen`)
    }

    lines.push("", "Mohon segera melengkapi rekap kehadiran guru hari ini.")

    await sendWhatsAppMessage(lines.join("\n"), settings.secretary_group)

    return NextResponse.json({
      success: true,
      message: `Pesan terkirim ke grup sekretaris: ${missing.rows.length} guru belum diabsen dari ${byClassroom.size} kelas.`,
      sent: true,
      pending_count: missing.rows.length,
      classroom_count: byClassroom.size,
      target: settings.secretary_group,
    })
  } catch (error) {
    console.error("Error sending pending guru rekap:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal mengirim pesan WA",
      },
      { status: 500 }
    )
  }
}
