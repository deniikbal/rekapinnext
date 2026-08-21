import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getWhatsAppSettings, sendWhatsAppMessage } from "@/lib/server/whatsapp"

type MissingStudent = {
  classroom_id: number
  classroom: string
  wa_group_id: string | null
  student_name: string
  nis: string | null
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${value}T00:00:00+07:00`))
}

function buildMessage(
  classroom: string,
  date: string,
  students: MissingStudent[]
) {
  const lines = [
    "*REKAPIN - Siswa Belum Absen*",
    `Kelas: ${classroom}`,
    `Tanggal: ${formatDate(date)}`,
    `Total belum absen: ${students.length} siswa`,
    "",
    "Daftar siswa:",
  ]

  students.forEach((s, i) => {
    lines.push(`${i + 1}. ${s.student_name}${s.nis ? ` (${s.nis})` : ""}`)
  })

  lines.push("", "Mohon segera diingatkan. Terima kasih.")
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
    const testMode = Boolean(body.test_mode)

    const result = await pool.query<MissingStudent>(
      `
        SELECT
          c.id AS classroom_id,
          c.name AS classroom,
          c.wa_group_id,
          s.name AS student_name,
          s.nis
        FROM classrooms c
        INNER JOIN students s
          ON s.classroom_id = c.id
          AND s.deleted_at IS NULL
          AND s.status = 'aktif'
        LEFT JOIN LATERAL (
          SELECT a2.student_id
          FROM attendance a2
          WHERE a2.student_id = s.id
            AND (a2.date + interval '7 hours')::date = $1::date
            AND a2.deleted_at IS NULL
          ORDER BY a2.updated_at DESC NULLS LAST, a2.created_at DESC NULLS LAST
          LIMIT 1
        ) a ON true
        WHERE c.deleted_at IS NULL
          AND a.student_id IS NULL
        ORDER BY c.name ASC, s.name ASC
      `,
      [date]
    )

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Semua siswa sudah absen pada tanggal ini" },
        { status: 400 }
      )
    }

    const grouped = new Map<
      number,
      {
        classroom: string
        wa_group_id: string | null
        students: MissingStudent[]
      }
    >()

    for (const student of result.rows) {
      const current = grouped.get(student.classroom_id) || {
        classroom: student.classroom,
        wa_group_id: student.wa_group_id,
        students: [],
      }
      current.students.push(student)
      grouped.set(student.classroom_id, current)
    }

    let testTarget: string | null = null
    if (testMode) {
      const settings = await getWhatsAppSettings()
      testTarget = settings?.target || null
      if (!testTarget) {
        return NextResponse.json(
          {
            error:
              "Nomor target test belum dikonfigurasi. Silakan isi di menu WhatsApp Configuration > Automation > Nomor Target Test.",
          },
          { status: 400 }
        )
      }
    }

    const sent: Array<{ classroom: string; count: number }> = []
    const skipped: Array<{ classroom: string; count: number; reason: string }> =
      []

    for (const item of grouped.values()) {
      if (!testMode) {
        if (!item.wa_group_id) {
          skipped.push({
            classroom: item.classroom,
            count: item.students.length,
            reason: "Nomor WA wali kelas belum diisi",
          })
          continue
        }

        if (item.wa_group_id.endsWith("@g.us")) {
          skipped.push({
            classroom: item.classroom,
            count: item.students.length,
            reason:
              "Nomor WA wali kelas masih berupa ID grup, bukan nomor pribadi",
          })
          continue
        }
      }

      const message = buildMessage(item.classroom, date, item.students)
      const destination = testMode ? testTarget! : item.wa_group_id!

      try {
        await sendWhatsAppMessage(message, destination)
        sent.push({ classroom: item.classroom, count: item.students.length })
      } catch (error) {
        skipped.push({
          classroom: item.classroom,
          count: item.students.length,
          reason:
            error instanceof Error
              ? error.message
              : "Gagal mengirim pesan WhatsApp",
        })
      }
    }

    if (sent.length === 0) {
      return NextResponse.json(
        {
          error: "Tidak ada notifikasi terkirim. Periksa nomor WA wali kelas.",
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
    console.error("Error sending missing notification:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim notifikasi siswa belum absen",
      },
      { status: 500 }
    )
  }
}
