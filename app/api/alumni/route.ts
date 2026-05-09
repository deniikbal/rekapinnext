import { NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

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
