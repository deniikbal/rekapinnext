import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

import { writeActivityLog } from "@/lib/server/activity-log"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const studentSelect = `
  id, name, nis, email, classroom_id, gender,
  created_at, updated_at, deleted_at, is_chief,
  status, photo, mutation_reason, mutation_date, pob, dob
`

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT ${studentSelect}
      FROM students
      WHERE deleted_at IS NULL AND status = 'aktif'
      ORDER BY created_at DESC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching students:", error)
    return NextResponse.json(
      { error: "Failed to fetch students" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const name = String(body.name || "").trim()

    if (!name) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        INSERT INTO students (
          name, nis, gender, pob, dob, classroom_id, is_chief, status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'aktif')
        RETURNING ${studentSelect}
      `,
      [
        name,
        body.nis ? String(body.nis).trim() : null,
        body.gender || null,
        body.pob ? String(body.pob).trim() : null,
        body.dob || null,
        body.classroom_id ? Number(body.classroom_id) : null,
        Boolean(body.is_chief),
      ]
    )

    await writeActivityLog({
      pool,
      request,
      action: "create",
      entity: "students",
      entityId: result.rows[0].id,
      description: `Membuat siswa ${result.rows[0].name}`,
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Error creating student:", error)
    return NextResponse.json(
      { error: "Failed to create student" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)
    const name = String(body.name || "").trim()

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi" },
        { status: 400 }
      )
    }

    const beforeResult = await pool.query(
      `SELECT ${studentSelect} FROM students WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    const result = await pool.query(
      `
        UPDATE students
        SET
          name = $1,
          nis = $2,
          gender = $3,
          pob = $4,
          dob = $5,
          classroom_id = $6,
          is_chief = $7,
          status = COALESCE($8, status),
          mutation_reason = COALESCE($9, mutation_reason),
          mutation_date = COALESCE($10, mutation_date),
          updated_at = now()
        WHERE id = $11 AND deleted_at IS NULL
        RETURNING ${studentSelect}
      `,
      [
        name,
        body.nis ? String(body.nis).trim() : null,
        body.gender || null,
        body.pob ? String(body.pob).trim() : null,
        body.dob || null,
        body.classroom_id ? Number(body.classroom_id) : null,
        Boolean(body.is_chief),
        body.status || null,
        body.mutation_reason ? String(body.mutation_reason).trim() : null,
        body.mutation_date || null,
        id,
      ]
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
      description: `Mengubah siswa ${result.rows[0].name}`,
      before: beforeResult.rows[0],
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error updating student:", error)
    return NextResponse.json(
      { error: "Failed to update student" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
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
      `SELECT ${studentSelect} FROM students WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    const result = await pool.query(
      `
        UPDATE students
        SET deleted_at = now(), updated_at = now()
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
      action: "delete",
      entity: "students",
      entityId: id,
      description: `Menghapus siswa ${beforeResult.rows[0]?.name || id}`,
      before: beforeResult.rows[0],
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting student:", error)
    return NextResponse.json(
      { error: "Failed to delete student" },
      { status: 500 }
    )
  }
}
