import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

// GET: hitung target untuk "kirim ke semua sekretaris" sekaligus.
// Return: per-kelas ringkasan (id, nama, jumlah sekretaris valid, jumlah guru pending).
// Tidak ada efek samping.
function getDayOfWeek(dateStr: string): number {
  const d = new Date(dateStr + "T00:00:00+07:00")
  const day = d.getDay()
  return day === 0 ? 7 : day
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams
    const date = sp.get("date")
    if (!date) {
      return NextResponse.json(
        { error: "date wajib diisi" },
        { status: 400 }
      )
    }
    const dayOfWeek = getDayOfWeek(date)

    // Kelas yang punya guru belum absen
    const pending = await pool.query(
      `
      SELECT
        ts.classroom_id,
        c.name AS classroom_name,
        COUNT(DISTINCT ts.teacher_id) AS pending_count
      FROM teacher_schedules ts
      JOIN classrooms c ON c.id = ts.classroom_id AND c.deleted_at IS NULL
      LEFT JOIN teacher_attendances ta
        ON ta.teacher_id = ts.teacher_id
        AND ta.classroom_id = ts.classroom_id
        AND ta.date = $1::date
        AND ta.deleted_at IS NULL
      WHERE ts.day_of_week = $2
        AND ts.deleted_at IS NULL
        AND ta.id IS NULL
      GROUP BY ts.classroom_id, c.name
      ORDER BY c.name ASC
      `,
      [date, dayOfWeek]
    )

    if (pending.rows.length === 0) {
      return NextResponse.json({
        date,
        total_classes: 0,
        total_messages: 0,
        total_skipped: 0,
        classes: [],
      })
    }

    // Hitung sekretaris valid per kelas (yang punya nomor)
    const classIds = pending.rows.map((r) => r.classroom_id)
    const secCount = await pool.query(
      `
      SELECT
        s.classroom_id,
        COUNT(*) AS secretary_count
      FROM students s
      WHERE s.classroom_id = ANY($1::int[])
        AND s.deleted_at IS NULL
        AND s.status = 'aktif'
        AND s.organization_role IN ('sekretaris', 'osis,sekretaris')
        AND s.phone IS NOT NULL
        AND length(regexp_replace(s.phone, '[^0-9]', '', 'g')) >= 8
      GROUP BY s.classroom_id
      `,
      [classIds]
    )

    const secMap = new Map<number, number>()
    for (const r of secCount.rows as Array<{
      classroom_id: number
      secretary_count: string
    }>) {
      secMap.set(r.classroom_id, Number(r.secretary_count))
    }

    const classes = (pending.rows as Array<{
      classroom_id: number
      classroom_name: string
      pending_count: string
    }>).map((r) => {
      const sec = secMap.get(r.classroom_id) ?? 0
      return {
        classroom_id: r.classroom_id,
        classroom_name: r.classroom_name,
        pending_count: Number(r.pending_count),
        secretary_count: sec,
        will_send: sec > 0,
      }
    })

    const totalMessages = classes.reduce((s, c) => s + c.secretary_count, 0)
    const totalSkipped = classes.filter((c) => !c.will_send).length

    return NextResponse.json({
      date,
      total_classes: classes.length,
      total_messages: totalMessages,
      total_skipped: totalSkipped,
      classes,
    })
  } catch (error) {
    console.error("Error previewing bulk secretary WA:", error)
    return NextResponse.json(
      { error: "Gagal mengambil ringkasan target" },
      { status: 500 }
    )
  }
}
