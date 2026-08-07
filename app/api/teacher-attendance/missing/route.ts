import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getDayOfWeekFromDate } from "@/lib/utils"

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams
    const date = sp.get("date") || getJakartaDate()
    const classroomId = sp.get("classroom_id")

    const dayOfWeek = getDayOfWeekFromDate(date)

    const filterClause = classroomId ? "AND ts.classroom_id = $3::int" : ""
    const params: (string | number)[] = [date, dayOfWeek]
    if (classroomId) params.push(Number(classroomId))

    const result = await pool.query(
      `
      SELECT
        ts.classroom_id,
        c.name AS classroom_name,
        ts.teacher_id,
        t.nama AS teacher_name,
        ts.subject,
        ts.sort_order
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
        ${filterClause}
      ORDER BY c.name ASC, ts.sort_order ASC, t.nama ASC
      `,
      params
    )

    // Group by classroom
    const classroomMap = new Map<
      number,
      {
        classroom_id: number
        classroom_name: string
        teachers: {
          teacher_id: string
          teacher_name: string
          subject: string | null
        }[]
      }
    >()

    for (const row of result.rows) {
      const cid = row.classroom_id as number
      if (!classroomMap.has(cid)) {
        classroomMap.set(cid, {
          classroom_id: cid,
          classroom_name: row.classroom_name,
          teachers: [],
        })
      }
      classroomMap.get(cid)!.teachers.push({
        teacher_id: row.teacher_id,
        teacher_name: row.teacher_name,
        subject: row.subject || null,
      })
    }

    const classrooms = Array.from(classroomMap.values())
    const totalMissing = classrooms.reduce(
      (sum, c) => sum + c.teachers.length,
      0
    )

    return NextResponse.json({
      date,
      day_of_week: dayOfWeek,
      total_classrooms: classrooms.length,
      total_missing: totalMissing,
      classrooms,
    })
  } catch (error) {
    console.error("Error fetching missing teacher attendance:", error)
    return NextResponse.json(
      { error: "Gagal memuat data kelas belum absen" },
      { status: 500 }
    )
  }
}
