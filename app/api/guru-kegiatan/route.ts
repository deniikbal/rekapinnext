import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { ensureActivitiesTables } from "@/lib/server/activities"

export async function GET(request: NextRequest) {
  try {
    await ensureActivitiesTables()
    const classroomId = Number(request.nextUrl.searchParams.get("classroom_id"))
    if (!classroomId) return NextResponse.json({ error: "classroom_id wajib" }, { status: 400 })

    const activities = await pool.query(
      `SELECT a.id, a.name, a.activity_date, a.is_all_classes
       FROM activities a
       WHERE a.deleted_at IS NULL
         AND (a.is_all_classes = true OR EXISTS(
           SELECT 1 FROM activity_classrooms ac WHERE ac.activity_id = a.id AND ac.classroom_id = $1
         ))
       ORDER BY a.activity_date DESC, a.id DESC`,
      [classroomId]
    )

    const ids = activities.rows.map((r: { id: number }) => Number(r.id))
    if (!ids.length) return NextResponse.json({ activities: [] })

    const statsRows = await pool.query(
      `SELECT a.id AS activity_id,
              COUNT(s.id)::int AS total,
              COUNT(CASE WHEN aa.status = 'Hadir' THEN 1 END)::int AS hadir
       FROM activities a
       JOIN students s
         ON s.classroom_id = $2
        AND s.deleted_at IS NULL
        AND (s.status = 'aktif' OR s.status IS NULL)
       LEFT JOIN activity_attendance aa
         ON aa.activity_id = a.id
        AND aa.student_id = s.id
       WHERE a.id = ANY($1)
         AND a.deleted_at IS NULL
         AND (a.is_all_classes = true
              OR EXISTS(SELECT 1 FROM activity_classrooms ac WHERE ac.activity_id = a.id AND ac.classroom_id = $2))
       GROUP BY a.id`,
      [ids, classroomId]
    )

    const statsMap: Record<number, { hadir: number; total: number; belum: number }> = {}
    for (const row of statsRows.rows) {
      const aid = Number(row.activity_id)
      const total = Number(row.total)
      const hadir = Number(row.hadir)
      statsMap[aid] = { hadir, total, belum: total - hadir }
    }

    return NextResponse.json({
      activities: activities.rows.map((r: Record<string, unknown>) => ({
        id: Number(r.id),
        name: r.name as string,
        activity_date:
          r.activity_date instanceof Date
            ? r.activity_date.toISOString().slice(0, 10)
            : String(r.activity_date).slice(0, 10),
        is_all_classes: Boolean(r.is_all_classes),
        stats: statsMap[Number(r.id)] || { hadir: 0, total: 0, belum: 0 },
      })),
    })
  } catch (e) {
    console.error("guru-kegiatan error:", e)
    return NextResponse.json({ error: "Gagal memuat kegiatan" }, { status: 500 })
  }
}
