import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

type AlfaStudent = {
  name: string
  nis: string | null
  classroom: string | null
  wa_group_id: string | null
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${value}T00:00:00+07:00`))
}

function buildAlfaMessage(
  date: string,
  classroom: string,
  students: AlfaStudent[]
) {
  const lines = [
    "*REKAPIN - Notifikasi Alfa Kelas*",
    `Kelas: ${classroom}`,
    `Tanggal: ${formatDate(date)}`,
    `Total alfa: ${students.length} siswa`,
    "",
    "Daftar siswa alfa:",
  ]

  students.forEach((student, index) => {
    lines.push(
      `${index + 1}. ${student.name}${student.nis ? ` (${student.nis})` : ""}`
    )
  })

  lines.push("", "Mohon ditindaklanjuti oleh wali kelas/BK terkait.")

  return lines.join("\n")
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const date = String(body.date || getJakartaDate())

    const result = await pool.query<AlfaStudent>(
      `
        SELECT
          s.name,
          s.nis,
          c.name AS classroom,
          c.wa_group_id
        FROM attendance a
        INNER JOIN students s ON s.id = a.student_id
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        WHERE (a.date + interval '7 hours')::date = $1::date
          AND a.deleted_at IS NULL
          AND s.deleted_at IS NULL
          AND s.status = 'aktif'
          AND lower(a.status) = 'alfa'
        ORDER BY c.name ASC NULLS LAST, s.name ASC
      `,
      [date]
    )

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada siswa alfa pada tanggal ini" },
        { status: 400 }
      )
    }

    const grouped = new Map<
      string,
      { classroom: string; target: string | null; students: AlfaStudent[] }
    >()

    for (const student of result.rows) {
      const classroom = student.classroom || "Belum ada kelas"
      const current = grouped.get(classroom) || {
        classroom,
        target: student.wa_group_id,
        students: [],
      }

      current.students.push(student)
      grouped.set(classroom, current)
    }

    const sent: Array<{ classroom: string; count: number }> = []
    const skipped: Array<{ classroom: string; count: number; reason: string }> =
      []

    for (const item of grouped.values()) {
      if (!item.target || item.target.endsWith("@g.us")) {
        skipped.push({
          classroom: item.classroom,
          count: item.students.length,
          reason: "Nomor WA wali kelas belum diisi (ID grup dilewati)",
        })
        continue
      }

      const message = buildAlfaMessage(date, item.classroom, item.students)
      await sendWhatsAppMessage(message, item.target)
      sent.push({ classroom: item.classroom, count: item.students.length })
    }

    if (sent.length === 0) {
      return NextResponse.json(
        {
          error:
            "Tidak ada notifikasi terkirim. Isi WhatsApp Group ID/Nomor WA pada data kelas terlebih dahulu.",
          skipped,
        },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      count: sent.reduce((total, item) => total + item.count, 0),
      sent,
      skipped,
    })
  } catch (error) {
    console.error("Error sending alfa notification to classrooms:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim notifikasi alfa ke wali kelas",
      },
      { status: 500 }
    )
  }
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

