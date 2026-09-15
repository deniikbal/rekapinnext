import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

// GET /api/public/students?q=  — pencarian publik (guru/TU): nama, NIS, NISN.
// Hanya kolom identitas dasar; tidak ada poin, pelanggaran, atau kontak.
export async function GET(request: NextRequest) {
  try {
    const search = request.nextUrl.searchParams.get("q")?.trim() ?? ""

    if (!search) {
      return NextResponse.json([])
    }

    const result = await pool.query(
      `
        SELECT
          s.id,
          s.name,
          s.nis,
          s.nisn,
          s.gender,
          s.photo,
          s.classroom_id,
          COALESCE(c.name, '-') AS classroom_name
        FROM students s
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        WHERE s.deleted_at IS NULL AND (s.status = 'aktif' OR s.status IS NULL)
          AND (
            s.name ILIKE $1
            OR s.nis ILIKE $1
            OR s.nisn ILIKE $1
          )
        ORDER BY s.name ASC
        LIMIT 30
      `,
      [`%${search}%`]
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching public students:", error)
    return NextResponse.json(
      { error: "Gagal memuat data siswa" },
      { status: 500 }
    )
  }
}
