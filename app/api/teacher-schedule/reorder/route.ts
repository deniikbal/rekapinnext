import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { entries } = body as {
      entries: { id: number; sort_order: number }[]
    }

    if (!entries?.length) {
      return NextResponse.json(
        { error: "entries wajib diisi" },
        { status: 400 }
      )
    }

    const client = await pool.connect()
    try {
      await client.query("BEGIN")
      for (const entry of entries) {
        const result = await client.query(
          `UPDATE teacher_schedules SET sort_order = $1, updated_at = now() WHERE id = $2 AND deleted_at IS NULL RETURNING id`,
          [entry.sort_order, entry.id]
        )
        if (!result.rowCount) {
          throw new Error(`Jadwal dengan id ${entry.id} tidak ditemukan`)
        }
      }
      await client.query("COMMIT")
      return NextResponse.json({ success: true })
    } catch (err) {
      await client.query("ROLLBACK")
      throw err
    } finally {
      client.release()
    }
  } catch (error) {
    console.error("Error reordering schedule:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengubah urutan jadwal",
      },
      { status: 500 }
    )
  }
}
