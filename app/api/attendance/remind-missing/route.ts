import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

const TARGET_GROUP = "120363429134103810@g.us"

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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const date = String(body.date || getJakartaDate())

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

    const message = rows.length
      ? [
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
      : [
          `*✅ Absensi ${formattedDate}*`,
          "",
          "Semua kelas sudah lengkap menginput presensi.",
        ].join("\n")

    await sendWhatsAppMessage(message, TARGET_GROUP)

    return NextResponse.json({
      success: true,
      date,
      total_missing_classes: rows.length,
      total_missing_students: missingCount,
    })
  } catch (error) {
    console.error("Error sending missing attendance reminder:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim pengingat absensi",
      },
      { status: 500 }
    )
  }
}
