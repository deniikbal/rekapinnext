import { NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        id, name, nis, email, gender, status
      FROM students
      WHERE deleted_at IS NULL AND status = 'lulus'
      ORDER BY name ASC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching alumni:", error)
    return NextResponse.json(
      { error: "Failed to fetch alumni" },
      { status: 500 }
    )
  }
}
