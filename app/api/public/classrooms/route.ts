import { NextResponse } from "next/server"

import { pool } from "@/lib/server/db"

export const dynamic = "force-dynamic"

// GET /api/public/classrooms — daftar kelas untuk halaman unggah berkas publik.
// Hanya id + nama kelas, tanpa data guru atau grup WhatsApp.
export async function GET() {
  try {
    const result = await pool.query(`
      SELECT c.id, c.name
      FROM classrooms c
      WHERE c.deleted_at IS NULL
      ORDER BY
        regexp_replace(c.name, '[0-9].*$', ''),
        COALESCE((regexp_match(c.name, '([0-9]+)'))[1]::int, 0),
        c.name ASC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("GET /api/public/classrooms", error)
    return NextResponse.json(
      { error: "Gagal memuat daftar kelas" },
      { status: 500 }
    )
  }
}
