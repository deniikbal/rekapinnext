import { headers } from "next/headers"
import { NextResponse } from "next/server"
import { Pool } from "pg"

import { auth } from "@/lib/auth"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

export async function GET() {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    })

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await pool.query(
      `SELECT id, name, email, image, role FROM "user" WHERE id = $1`,
      [session.user.id]
    )

    if (!result.rowCount) {
      return NextResponse.json({ error: "User tidak ditemukan" }, { status: 404 })
    }

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error fetching current user:", error)
    return NextResponse.json(
      { error: "Gagal mengambil user aktif" },
      { status: 500 }
    )
  }
}
