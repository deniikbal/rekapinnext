import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

// Siswa yang TIDAK punya record absensi pada hari-hari efektif kelasnya.
//
// "Hari efektif" = hari kerja (Senin–Jumat), bukan libur nasional, DAN ada
// record absensi di kelas siswa itu dalam periode. Tiga saringan itu perlu:
//
// - Per kelas, bukan global: kelas yang punya kegiatan Sabtu (mis. X 12 = 98
//   hari) tidak boleh memaksa kelas lain (96 hari) dianggap bolong.
// - Senin–Jumat + bukan libur: record nyasar di Sabtu/Minggu (18–19 Jul 2026)
//   atau di hari libur nasional (25 Agu 2026) tidak boleh jadi tuntutan.
//   Tanpa saringan ini, satu siswa yang tidak ikut record libur dianggap
//   "belum absen" padahal sekolah memang libur.
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get("start_date")
    const endDate = searchParams.get("end_date")
    const classroomId = searchParams.get("classroom_id")

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "Rentang tanggal wajib diisi" },
        { status: 400 }
      )
    }

    const values: Array<string | number> = [startDate, endDate]
    const studentConditions = [
      "s.deleted_at IS NULL",
      "(s.status = 'aktif' OR s.status IS NULL)",
    ]

    if (classroomId && classroomId !== "all") {
      values.push(Number(classroomId))
      studentConditions.push(`s.classroom_id = $${values.length}`)
    }

    const result = await pool.query(
      `
        WITH class_days AS (
          SELECT s.classroom_id, (a.date + interval '7 hours')::date AS d
          FROM attendance a
          JOIN students s ON s.id = a.student_id AND s.deleted_at IS NULL
          WHERE a.deleted_at IS NULL
            AND (a.date + interval '7 hours')::date BETWEEN $1::date AND $2::date
            AND extract(dow from (a.date + interval '7 hours')::date) BETWEEN 1 AND 5
            AND NOT EXISTS (
              SELECT 1 FROM national_holidays h
              WHERE h.holiday_date = (a.date + interval '7 hours')::date
                AND h.is_active
            )
          GROUP BY 1, 2
        ),
        student_days AS (
          SELECT a.student_id, (a.date + interval '7 hours')::date AS d
          FROM attendance a
          WHERE a.deleted_at IS NULL
            AND (a.date + interval '7 hours')::date BETWEEN $1::date AND $2::date
          GROUP BY 1, 2
        ),
        expected AS (
          SELECT classroom_id, count(*)::int AS expected
          FROM class_days
          GROUP BY 1
        ),
        missing AS (
          SELECT
            s.id AS student_id,
            count(*)::int AS missing_count,
            array_agg(to_char(cd.d, 'YYYY-MM-DD') ORDER BY cd.d) AS dates
          FROM students s
          JOIN class_days cd ON cd.classroom_id = s.classroom_id
          LEFT JOIN student_days sd ON sd.student_id = s.id AND sd.d = cd.d
          WHERE ${studentConditions.join(" AND ")}
            AND sd.student_id IS NULL
          GROUP BY s.id
        )
        SELECT
          s.id,
          s.name,
          s.nis,
          c.id AS classroom_id,
          c.name AS classroom,
          COALESCE(e.expected, 0)::int AS expected,
          (COALESCE(e.expected, 0) - COALESCE(m.missing_count, 0))::int AS present,
          COALESCE(m.missing_count, 0)::int AS missing,
          COALESCE(m.dates, '{}') AS missing_dates
        FROM students s
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        LEFT JOIN expected e ON e.classroom_id = s.classroom_id
        LEFT JOIN missing m ON m.student_id = s.id
        WHERE ${studentConditions.join(" AND ")}
        ORDER BY COALESCE(m.missing_count, 0) DESC, c.name ASC NULLS LAST, s.name ASC
      `,
      values
    )

    const rows = result.rows as Array<{ missing: number }>
    const incomplete = rows.filter((row) => row.missing > 0)

    return NextResponse.json({
      start_date: startDate,
      end_date: endDate,
      total_students: rows.length,
      incomplete_students: incomplete.length,
      rows: incomplete,
    })
  } catch (error) {
    console.error("Error fetching missing attendance:", error)
    return NextResponse.json(
      { error: "Gagal memuat data siswa yang belum absen" },
      { status: 500 }
    )
  }
}
