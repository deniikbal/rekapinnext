import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

export async function POST(request: NextRequest) {
  try {
    const { nip } = await request.json()
    if (!nip)
      return NextResponse.json({ error: "NIP wajib diisi" }, { status: 400 })

    const result = await pool.query(
      `SELECT t.id, t.nama AS name, t.nip, c.id AS classroom_id, c.name AS classroom_name
       FROM teachers t
       LEFT JOIN classrooms c ON c.teacher_id = t.id AND c.deleted_at IS NULL
       WHERE t.nip = $1 AND t.deleted_at IS NULL
       LIMIT 1`,
      [nip.trim()]
    )

    if (!result.rows[0]) {
      return NextResponse.json(
        { error: "NIP tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error guru login:", error)
    return NextResponse.json({ error: "Gagal login" }, { status: 500 })
  }
}
