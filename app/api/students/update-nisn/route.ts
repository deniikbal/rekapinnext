import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const data: Array<{ nis: string; nisn: string }> = body.data

    if (!Array.isArray(data) || data.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data untuk diupdate" },
        { status: 400 }
      )
    }

    const validEntries: Array<{ nis: string; nisn: string }> = []
    const errors: Array<{ nis: string; error: string }> = []

    for (const entry of data) {
      const nis = String(entry.nis || "").trim()
      const nisn = String(entry.nisn || "").trim()

      if (!nis) {
        errors.push({ nis: entry.nis || "(kosong)", error: "NIS kosong" })
        continue
      }
      if (!nisn) {
        errors.push({ nis, error: "NISN kosong" })
        continue
      }

      validEntries.push({ nis, nisn })
    }

    if (validEntries.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data valid untuk diupdate", details: errors },
        { status: 400 }
      )
    }

    let updated = 0
    let notFound = 0
    const notFoundNis: string[] = []

    for (const entry of validEntries) {
      const result = await pool.query(
        `UPDATE students
         SET nisn = $1, updated_at = now()
         WHERE nis = $2 AND deleted_at IS NULL
         RETURNING id`,
        [entry.nisn, entry.nis]
      )

      if (result.rowCount && result.rowCount > 0) {
        updated++
      } else {
        notFound++
        notFoundNis.push(entry.nis)
      }
    }

    return NextResponse.json({
      success: true,
      updated,
      notFound,
      notFoundNis: notFoundNis.length > 0 ? notFoundNis : undefined,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error) {
    console.error("Error updating NISN:", error)
    return NextResponse.json(
      { error: "Gagal mengupdate NISN" },
      { status: 500 }
    )
  }
}
