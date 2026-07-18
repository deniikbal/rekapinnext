import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const data: Array<{ nisn: string; nis: string }> = body.data

    if (!Array.isArray(data) || data.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data untuk diupdate" },
        { status: 400 }
      )
    }

    const validEntries: Array<{ nisn: string; nis: string }> = []
    const errors: Array<{ nisn: string; error: string }> = []

    for (const entry of data) {
      const nisn = String(entry.nisn || "").trim()
      const nis = String(entry.nis || "").trim()

      if (!nisn) {
        errors.push({ nisn: entry.nisn || "(kosong)", error: "NISN kosong" })
        continue
      }
      if (!nis) {
        errors.push({ nisn, error: "NIS kosong" })
        continue
      }

      validEntries.push({ nisn, nis })
    }

    if (validEntries.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data valid untuk diupdate", details: errors },
        { status: 400 }
      )
    }

    let updated = 0
    let notFound = 0
    const notFoundNisn: string[] = []

    for (const entry of validEntries) {
      const result = await pool.query(
        `UPDATE students
         SET nis = $1, updated_at = now()
         WHERE nisn = $2 AND deleted_at IS NULL
         RETURNING id`,
        [entry.nis, entry.nisn]
      )

      if (result.rowCount && result.rowCount > 0) {
        updated++
      } else {
        notFound++
        notFoundNisn.push(entry.nisn)
      }
    }

    return NextResponse.json({
      success: true,
      updated,
      notFound,
      notFoundNisn: notFoundNisn.length > 0 ? notFoundNisn : undefined,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error) {
    console.error("Error updating NIS:", error)
    return NextResponse.json(
      { error: "Gagal mengupdate NIS" },
      { status: 500 }
    )
  }
}
