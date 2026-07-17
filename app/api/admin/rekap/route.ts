import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams
    const classroomId = sp.get("classroom_id")
    const startDate = sp.get("start_date")
    const endDate = sp.get("end_date")

    const today = new Date().toISOString().slice(0, 10)
    const firstOfMonth = today.slice(0, 8) + "01"
    const start = startDate || firstOfMonth
    const end = endDate || today

    const filterClause = classroomId ? "AND s.classroom_id = $1::int" : ""
    const dateOffset = classroomId ? 1 : 0
    const params: (string | number)[] = []
    if (classroomId) params.push(Number(classroomId))
    params.push(start, end)

    const result = await pool.query(
      `SELECT
        c.id AS classroom_id,
        c.name AS classroom_name,
        s.id AS student_id,
        s.name AS student_name,
        s.nis,
        COUNT(CASE WHEN lower(a.status) = 'hadir' THEN 1 END)::int AS hadir,
        COUNT(CASE WHEN lower(a.status) = 'sakit' THEN 1 END)::int AS sakit,
        COUNT(CASE WHEN lower(a.status) = 'izin' THEN 1 END)::int AS izin,
        COUNT(CASE WHEN lower(a.status) = 'alfa' THEN 1 END)::int AS alfa
       FROM students s
       JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
       LEFT JOIN attendance a ON a.student_id = s.id
         AND (a.date + interval '7 hours')::date >= $${1 + dateOffset}::date
         AND (a.date + interval '7 hours')::date <= $${2 + dateOffset}::date
         AND a.deleted_at IS NULL
       WHERE s.deleted_at IS NULL
         AND (s.status = 'aktif' OR s.status IS NULL)
         ${filterClause}
       GROUP BY c.id, c.name, s.id, s.name, s.nis
       ORDER BY c.name ASC, s.name ASC`,
      params
    )

    // Group results by classroom
    const classroomMap = new Map<
      number,
      {
        classroom_id: number
        classroom_name: string
        hadir: number
        sakit: number
        izin: number
        alfa: number
        total: number
        students: {
          student_id: number
          student_name: string
          nis: string | null
          hadir: number
          sakit: number
          izin: number
          alfa: number
          total: number
        }[]
      }
    >()

    for (const row of result.rows) {
      const cid = row.classroom_id as number
      if (!classroomMap.has(cid)) {
        classroomMap.set(cid, {
          classroom_id: cid,
          classroom_name: row.classroom_name,
          hadir: 0,
          sakit: 0,
          izin: 0,
          alfa: 0,
          total: 0,
          students: [],
        })
      }
      const cls = classroomMap.get(cid)!
      const studentTotal = row.hadir + row.sakit + row.izin + row.alfa
      cls.hadir += row.hadir
      cls.sakit += row.sakit
      cls.izin += row.izin
      cls.alfa += row.alfa
      cls.total += studentTotal
      cls.students.push({
        student_id: row.student_id,
        student_name: row.student_name,
        nis: row.nis,
        hadir: row.hadir,
        sakit: row.sakit,
        izin: row.izin,
        alfa: row.alfa,
        total: studentTotal,
      })
    }

    return NextResponse.json({
      start_date: start,
      end_date: end,
      classrooms: Array.from(classroomMap.values()),
    })
  } catch (error) {
    console.error("Error admin rekap:", error)
    return NextResponse.json({ error: "Gagal memuat rekap" }, { status: 500 })
  }
}
