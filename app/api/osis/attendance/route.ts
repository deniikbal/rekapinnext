import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

const MPLS_DATES = [
  "2026-07-15",
  "2026-07-16",
  "2026-07-17",
  "2026-07-20",
  "2026-07-21",
]

export async function GET() {
  try {
    const dates = MPLS_DATES.map((d) => `'${d}'::date`).join(",")

    const result = await pool.query(
      `
      WITH mpls_students AS (
        SELECT s.id, s.name, s.nis, c.id AS classroom_id, c.name AS classroom_name
        FROM students s
        JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        WHERE s.deleted_at IS NULL
          AND s.status = 'aktif'
          AND LOWER(c.name) = 'mpls'
      ),
      mpls_attendance AS (
        SELECT
          a.student_id,
          (a.date + interval '7 hours')::date AS adate,
          lower(a.status) AS status
        FROM attendance a
        WHERE a.deleted_at IS NULL
          AND (a.date + interval '7 hours')::date = ANY (ARRAY[${dates}])
      ),
      per_student AS (
        SELECT
          ms.id,
          ms.name,
          ms.nis,
          ms.classroom_id,
          ms.classroom_name,
          COALESCE(
            jsonb_object_agg(
              COALESCE(ma.adate::text, ''),
              COALESCE(ma.status, 'belum_absen')
            ) FILTER (WHERE ma.adate IS NOT NULL),
            '{}'::jsonb
          ) AS attendance,
          COUNT(*) FILTER (WHERE ma.status = 'hadir')::int AS hadir,
          COUNT(*) FILTER (WHERE ma.status = 'sakit')::int AS sakit,
          COUNT(*) FILTER (WHERE ma.status = 'izin')::int AS izin,
          COUNT(*) FILTER (WHERE ma.status = 'alfa')::int AS alfa
        FROM mpls_students ms
        LEFT JOIN mpls_attendance ma ON ma.student_id = ms.id
        GROUP BY ms.id, ms.name, ms.nis, ms.classroom_id, ms.classroom_name
      )
      SELECT
        classroom_id,
        classroom_name,
        jsonb_agg(
          jsonb_build_object(
            'id', id,
            'name', name,
            'nis', nis,
            'attendance', attendance,
            'hadir', hadir,
            'sakit', sakit,
            'izin', izin,
            'alfa', alfa,
            'tanpa_keterangan', 5 - (hadir + sakit + izin + alfa)
          ) ORDER BY name ASC
        ) AS students,
        COUNT(*)::int AS total_students
      FROM per_student
      GROUP BY classroom_id, classroom_name
      ORDER BY classroom_name ASC
      `,
    )

    return NextResponse.json({
      dates: MPLS_DATES,
      classrooms: result.rows.map((row) => ({
        id: row.classroom_id,
        name: row.classroom_name,
        total_students: row.total_students,
        students: row.students,
      })),
    })
  } catch (error) {
    console.error("Error fetching MPLS attendance:", error)
    return NextResponse.json(
      { error: "Gagal memuat data absensi MPLS" },
      { status: 500 }
    )
  }
}
