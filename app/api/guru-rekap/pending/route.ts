import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

const DAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
]

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams
    const dateParam = sp.get("date")

    if (!dateParam) {
      return NextResponse.json(
        { error: "Parameter date wajib diisi" },
        { status: 400 }
      )
    }

    const date = dateParam
    // ISODOW: Monday=1 .. Sunday=7
    const dowResult = await pool.query(
      `SELECT EXTRACT(ISODOW FROM $1::date)::int AS dow`,
      [date]
    )
    const dayOfWeek = dowResult.rows[0].dow as number
    const dayName = DAY_NAMES[dayOfWeek] ?? "—"

    // All scheduled (classroom, teacher) pairs for that day of week
    const scheduleResult = await pool.query(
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
      WHERE ts.deleted_at IS NULL
        AND ts.day_of_week = $1
      ORDER BY c.name ASC, ts.sort_order ASC, t.nama ASC
      `,
      [dayOfWeek]
    )

    // All attendances for that date (classroom_id, teacher_id)
    const attendanceResult = await pool.query(
      `
      SELECT
        ta.classroom_id,
        ta.teacher_id
      FROM teacher_attendances ta
      JOIN classrooms c ON c.id = ta.classroom_id AND c.deleted_at IS NULL
      JOIN teachers t ON t.id = ta.teacher_id AND t.deleted_at IS NULL
      WHERE ta.deleted_at IS NULL
        AND ta.date = $1::date
      `,
      [date]
    )

    const attended = new Set<string>()
    for (const row of attendanceResult.rows) {
      attended.add(`${row.classroom_id}-${row.teacher_id}`)
    }

    // Group by classroom
    const classroomMap = new Map<
      number,
      {
        classroom_id: number
        classroom_name: string
        total_scheduled: number
        total_attended: number
        pending: {
          teacher_id: string
          teacher_name: string
          subject: string
        }[]
      }
    >()

    const collator = new Intl.Collator("id", { numeric: true })

    for (const row of scheduleResult.rows) {
      const cid = row.classroom_id as number
      if (!classroomMap.has(cid)) {
        classroomMap.set(cid, {
          classroom_id: cid,
          classroom_name: row.classroom_name,
          total_scheduled: 0,
          total_attended: 0,
          pending: [],
        })
      }
      const cls = classroomMap.get(cid)!
      cls.total_scheduled++
      const key = `${cid}-${row.teacher_id}`
      if (attended.has(key)) {
        cls.total_attended++
      } else {
        cls.pending.push({
          teacher_id: row.teacher_id,
          teacher_name: row.teacher_name,
          subject: row.subject || "",
        })
      }
    }

    const classrooms = Array.from(classroomMap.values()).sort((a, b) =>
      collator.compare(a.classroom_name, b.classroom_name)
    )

    return NextResponse.json({
      date,
      day_of_week: dayOfWeek,
      day_name: dayName,
      classrooms,
    })
  } catch (error) {
    console.error("Error guru rekap pending:", error)
    return NextResponse.json(
      { error: "Gagal memuat data belum absen" },
      { status: 500 }
    )
  }
}
