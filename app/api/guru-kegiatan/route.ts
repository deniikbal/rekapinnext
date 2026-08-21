import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { ensureActivitiesTables } from "@/lib/server/activities"

export async function GET(request: NextRequest) {
  try {
    await ensureActivitiesTables()
    const classroomId = Number(request.nextUrl.searchParams.get("classroom_id"))
    if (!classroomId) return NextResponse.json({ error: "classroom_id wajib" }, { status: 400 })

    const activities = await pool.query(
      `SELECT a.id, a.name, a.activity_date, a.is_all_classes,
        EXISTS(SELECT 1 FROM activity_classrooms ac WHERE ac.activity_id=a.id AND ac.classroom_id=$1) AS for_my_class
       FROM activities a WHERE a.deleted_at IS NULL
       AND (a.is_all_classes=true OR EXISTS(SELECT 1 FROM activity_classrooms ac WHERE ac.activity_id=a.id AND ac.classroom_id=$1))
       ORDER BY a.activity_date DESC, a.id DESC`,
      [classroomId]
    )

    const ids = activities.rows.map((r: {id:number}) => Number(r.id))
    const stats: Record<number, { hadir: number; total: number; belum: number }> = {}
    if (ids.length) {
      const r = await pool.query(
        `SELECT ac.activity_id, u.id AS classroom_id, COUNT(*)::int AS total,
           COUNT(aa.id)::int AS hadir
         FROM activity_classrooms ac
         JOIN students s ON s.classroom_id=ac.classroom_id AND s.deleted_at IS NULL
         JOIN classrooms u ON u.id=s.classroom_id
         LEFT JOIN activity_attendance aa ON aa.activity_id=ac.activity_id AND aa.student_id=s.id
         WHERE ac.activity_id = ANY($1) AND ac.classroom_id=$2
         GROUP BY ac.activity_id, u.id`,
        [ids, classroomId]
      )
      // untuk is_all_classes, hitung juga
      const r2 = await pool.query(
        `SELECT a.id AS activity_id, $2::int AS classroom_id, COUNT(s.id)::int AS total,
           COUNT(aa.id)::int AS hadir
         FROM activities a
         JOIN students s ON s.classroom_id=$2 AND s.deleted_at IS NULL
         LEFT JOIN activity_attendance aa ON aa.activity_id=a.id AND aa.student_id=s.id
         WHERE a.id = ANY($1) AND a.is_all_classes=true AND a.deleted_at IS NULL
         GROUP BY a.id`,
        [ids, classroomId]
      )
      for (const row of [...r.rows, ...r2.rows]) {
        const aid = Number(row.activity_id)
        stats[aid] = { hadir: Number(row.hadir), total: Number(row.total), belum: Number(row.total) - Number(row.hadir) }
      }
    }

    return NextResponse.json({
      activities: activities.rows.map((r: Record<string, unknown>) => ({
        id: Number(r.id),
        name: r.name as string,
        activity_date: (r.activity_date instanceof Date ? r.activity_date.toISOString().slice(0,10) : String(r.activity_date).slice(0,10)),
        is_all_classes: Boolean(r.is_all_classes),
        stats: stats[Number(r.id)] || { hadir: 0, total: 0, belum: 0 },
      })),
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: "Gagal memuat kegiatan" }, { status: 500 })
  }
}
