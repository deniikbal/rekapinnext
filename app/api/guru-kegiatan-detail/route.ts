import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const activityId = Number(request.nextUrl.searchParams.get("activity_id"))
    const classroomId = Number(request.nextUrl.searchParams.get("classroom_id"))
    if (!activityId || !classroomId) {
      return NextResponse.json(
        { error: "activity_id & classroom_id wajib" },
        { status: 400 }
      )
    }

    const rows = await pool.query(
      `SELECT
         s.id, s.name, s.nis,
         CASE WHEN aa.id IS NOT NULL THEN aa.status ELSE NULL END AS status,
         aa.photo_url,
         aa.latitude,
         aa.longitude,
         aa.created_at AS attendance_time
       FROM students s
       LEFT JOIN activity_attendance aa
         ON aa.activity_id = $1 AND aa.student_id = s.id
       WHERE s.classroom_id = $2
         AND s.deleted_at IS NULL
         AND (s.status = 'aktif' OR s.status IS NULL)
       ORDER BY
         CASE WHEN aa.status = 'Hadir' THEN 0 WHEN aa.status IS NULL THEN 1 ELSE 2 END,
         s.name ASC`,
      [activityId, classroomId]
    )

    return NextResponse.json({
      students: rows.rows.map((r: Record<string, unknown>) => ({
        id: Number(r.id),
        name: r.name as string,
        nis: r.nis as string | null,
        status: (r.status as string) || null,
        photo_url: (r.photo_url as string) || null,
        latitude: r.latitude != null ? Number(r.latitude) : null,
        longitude: r.longitude != null ? Number(r.longitude) : null,
        attendance_time:
          r.attendance_time instanceof Date
            ? r.attendance_time.toISOString()
            : (r.attendance_time as string | null),
      })),
    })
  } catch (e) {
    console.error("guru-kegiatan-detail error:", e)
    return NextResponse.json(
      { error: "Gagal memuat detail kegiatan" },
      { status: 500 }
    )
  }
}
