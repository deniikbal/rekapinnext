import { NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

const studentWithClassSelect = `
  s.id,
  s.name,
  s.nis,
  s.email,
  s.classroom_id,
  c.name AS classroom_name,
  s.gender,
  s.is_chief,
  s.organization_role,
  s.status,
  s.pob,
  to_char(s.dob, 'YYYY-MM-DD') AS dob,
  s.created_at,
  s.updated_at
`

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT ${studentWithClassSelect}
      FROM students s
      LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
      WHERE s.deleted_at IS NULL AND s.status = 'aktif'
      ORDER BY s.name ASC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching students with class:", error)
    return NextResponse.json(
      { error: "Failed to fetch students with class" },
      { status: 500 }
    )
  }
}
