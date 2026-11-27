import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { writeActivityLog } from "@/lib/server/activity-log"

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        s.id,
        s.name,
        s.nis,
        s.gender,
        s.status,
        s.mutation_reason,
        s.mutation_date,
        s.created_at,
        c.name AS classroom_name
      FROM students s
      LEFT JOIN classrooms c ON c.id = s.classroom_id
      WHERE
        s.deleted_at IS NULL
        AND s.status <> 'aktif'
        AND s.status <> 'lulus'
      ORDER BY s.mutation_date DESC NULLS LAST, s.created_at DESC NULLS LAST, s.name ASC
    `)

    return NextResponse.json(result.rows, {
      headers: { "Cache-Control": "no-store" },
    })
  } catch (error) {
    console.error("Error fetching mutation students:", error)
    return NextResponse.json(
      { error: "Failed to fetch mutation students" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    const beforeResult = await pool.query(
      `SELECT id, name, nis, status, mutation_reason, mutation_date FROM students WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    const result = await pool.query(
      `
        UPDATE students
        SET
          status = 'aktif',
          mutation_reason = NULL,
          mutation_date = NULL,
          updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "students",
      entityId: id,
      description: `Mengembalikan siswa ${beforeResult.rows[0]?.name || id} menjadi aktif`,
      before: beforeResult.rows[0],
      after: { id, status: "aktif" },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error restoring mutation student:", error)
    return NextResponse.json(
      { error: "Failed to restore mutation student" },
      { status: 500 }
    )
  }
}
