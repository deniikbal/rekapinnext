import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams
    const classroomId = sp.get("classroom_id")
    const startDate = sp.get("start_date")
    const endDate = sp.get("end_date")
    const month = sp.get("month")

    let start: string, end: string
    if (startDate && endDate) {
      start = startDate
      end = endDate
    } else if (month) {
      start = `${month}-01`
      end = `${month}-31`
    } else {
      return NextResponse.json(
        { error: "Range tanggal wajib" },
        { status: 400 }
      )
    }

    const filterClause = classroomId ? "AND ta.classroom_id = $3::int" : ""
    const params: (string | number)[] = [start, end]
    if (classroomId) params.push(Number(classroomId))

    const result = await pool.query(
      `SELECT
        ta.id AS attendance_id,
        ta.date,
        ta.classroom_id,
        c.name AS classroom_name,
        ta.teacher_id,
        t.nama AS teacher_name,
        ta.status,
        ta.filled_by,
        s.name AS filled_by_name,
        ts.subject
       FROM teacher_attendances ta
       JOIN classrooms c ON c.id = ta.classroom_id AND c.deleted_at IS NULL
       JOIN teachers t ON t.id = ta.teacher_id AND t.deleted_at IS NULL
       LEFT JOIN students s ON s.id = ta.filled_by AND s.deleted_at IS NULL
       LEFT JOIN LATERAL (
         SELECT ts.subject
         FROM teacher_schedules ts
         WHERE ts.classroom_id = ta.classroom_id
           AND ts.teacher_id = ta.teacher_id
           AND ts.deleted_at IS NULL
         ORDER BY
           CASE WHEN ts.day_of_week = EXTRACT(ISODOW FROM ta.date)::int THEN 0 ELSE 1 END,
           ts.day_of_week
         LIMIT 1
       ) ts ON true
       WHERE ta.deleted_at IS NULL
         AND ta.date >= $1::date
         AND ta.date <= $2::date
         ${filterClause}
       ORDER BY ta.date DESC, c.name ASC, t.nama ASC`,
      params
    )

    // Group by date → classroom
    const dateMap = new Map<
      string,
      Map<
        number,
        {
          classroom_name: string
          hadir: number
          tugas: number
          tidak_hadir: number
          entries: {
            attendance_id: number
            teacher_id: string
            teacher_name: string
            status: string
            subject: string | null
            filled_by_name: string | null
          }[]
        }
      >
    >()

    for (const row of result.rows) {
      // Normalize DATE / ISO timestamp to YYYY-MM-DD
      const d = row.date instanceof Date
        ? row.date.toISOString().slice(0, 10)
        : String(row.date).slice(0, 10)
      const cid = row.classroom_id as number

      if (!dateMap.has(d)) dateMap.set(d, new Map())
      const cmap = dateMap.get(d)!

      if (!cmap.has(cid)) {
        cmap.set(cid, {
          classroom_name: row.classroom_name,
          hadir: 0,
          tugas: 0,
          tidak_hadir: 0,
          entries: [],
        })
      }

      const g = cmap.get(cid)!
      g.entries.push({
        attendance_id: row.attendance_id,
        teacher_id: row.teacher_id,
        teacher_name: row.teacher_name,
        status: row.status,
        subject: row.subject || null,
        filled_by_name: row.filled_by_name,
      })

      if (row.status === "hadir") g.hadir++
      else if (row.status === "tugas") g.tugas++
      else if (row.status === "tidak_hadir") g.tidak_hadir++
    }

    const dates = Array.from(dateMap.entries()).map(([date, cmap]) => ({
      date,
      classrooms: Array.from(cmap.entries()).map(([classroom_id, data]) => ({
        classroom_id,
        ...data,
      })),
    }))

    return NextResponse.json({ start_date: start, end_date: end, dates })
  } catch (error) {
    console.error("Error guru rekap:", error)
    return NextResponse.json({ error: "Gagal memuat rekap" }, { status: 500 })
  }
}
