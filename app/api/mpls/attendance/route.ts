import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

const MPLS_DATES = [
  "2026-07-15",
  "2026-07-16",
  "2026-07-17",
  "2026-07-20",
  "2026-07-21",
]

const VALID_STATUSES = ["hadir", "sakit", "izin", "alfa"] as const

export async function POST(request: NextRequest) {
  const client = await pool.connect()
  try {
    const body = await request.json()
    const studentId = Number(body.student_id)
    const date = body.date as string
    const status = (body.status as string)?.toLowerCase()

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    if (!date || !MPLS_DATES.includes(date)) {
      return NextResponse.json(
        { error: "Tanggal tidak valid" },
        { status: 400 }
      )
    }

    if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
      return NextResponse.json({ error: "Status tidak valid" }, { status: 400 })
    }

    await client.query("BEGIN")

    const existing = await client.query(
      `
        SELECT id
        FROM attendance
        WHERE student_id = $1
          AND (date + interval '7 hours')::date = $2::date
          AND deleted_at IS NULL
        ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
        LIMIT 1
      `,
      [studentId, date]
    )

    if (existing.rows[0]?.id) {
      await client.query(
        `
          UPDATE attendance
          SET status = $1, updated_at = now()
          WHERE id = $2
        `,
        [status, existing.rows[0].id]
      )
    } else {
      try {
        await client.query(
          `
            INSERT INTO attendance (student_id, date, status, created_at, updated_at)
            VALUES ($1, timezone('UTC', ($2 || 'T12:00:00+07:00')::timestamptz), $3, now(), now())
          `,
          [studentId, date, status]
        )
      } catch (insertErr) {
        if (
          insertErr instanceof Error &&
          "code" in insertErr &&
          insertErr.code === "23505"
        ) {
          const retry = await client.query(
            `SELECT id FROM attendance WHERE student_id = $1 AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL LIMIT 1`,
            [studentId, date]
          )
          if (retry.rows[0]?.id) {
            await client.query(
              `UPDATE attendance SET status = $1, updated_at = now() WHERE id = $2`,
              [status, retry.rows[0].id]
            )
          } else {
            throw insertErr
          }
        } else {
          throw insertErr
        }
      }
    }

    await client.query("COMMIT")

    return NextResponse.json({ ok: true, student_id: studentId, date, status })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error updating MPLS attendance:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan absensi" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}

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
          AND LOWER(c.name) LIKE 'x %'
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
            'tanpa_keterangan', ${MPLS_DATES.length} - (hadir + sakit + izin + alfa)
          ) ORDER BY name ASC
        ) AS students,
        COUNT(*)::int AS total_students
      FROM per_student
      GROUP BY classroom_id, classroom_name
      ORDER BY
        regexp_replace(classroom_name, '\\d+', '', 'g'),
        COALESCE(substring(classroom_name FROM '\\d+')::int, 0)
      `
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
