import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { writeActivityLog } from "@/lib/server/activity-log"

const teacherSelect = `
  id, nama, nip, nuptk, jenis_kelamin, tempat_lahir,
  tanggal_lahir, alamat_jalan, created_at, updated_at, deleted_at
`

export async function GET(request: NextRequest) {
  try {
    const status = request.nextUrl.searchParams.get("status") || "active"

    const filters: string[] = []
    const params: (string | null)[] = []

    if (status === "active") {
      filters.push("deleted_at IS NULL")
    } else if (status === "inactive") {
      filters.push("deleted_at IS NOT NULL")
    }
    // "all" = no filter

    const where = filters.length ? `WHERE ${filters.join(" AND ")}` : ""

    const result = await pool.query(`
      SELECT ${teacherSelect}
      FROM teachers
      ${where}
      ORDER BY nama ASC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching teachers:", error)
    return NextResponse.json(
      { error: "Failed to fetch teachers" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const nama = String(body.nama || "").trim()

    if (!nama) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        INSERT INTO teachers (
          nama, nip, nuptk, tempat_lahir, tanggal_lahir, alamat_jalan
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING ${teacherSelect}
      `,
      [
        nama,
        body.nip ? String(body.nip).trim() : null,
        body.nuptk ? String(body.nuptk).trim() : null,
        body.tempat_lahir ? String(body.tempat_lahir).trim() : null,
        body.tanggal_lahir || null,
        body.alamat_jalan ? String(body.alamat_jalan).trim() : null,
      ]
    )

    await writeActivityLog({
      pool,
      request,
      action: "create",
      entity: "teachers",
      entityId: result.rows[0].id,
      description: `Membuat guru ${result.rows[0].nama}`,
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Error creating teacher:", error)
    return NextResponse.json(
      { error: "Failed to create teacher" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const id = String(body.id || "").trim()
    const nama = String(body.nama || "").trim()

    if (!id) {
      return NextResponse.json(
        { error: "ID guru tidak valid" },
        { status: 400 }
      )
    }

    if (!nama) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi" },
        { status: 400 }
      )
    }

    const beforeResult = await pool.query(
      `SELECT ${teacherSelect} FROM teachers WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    const result = await pool.query(
      `
        UPDATE teachers
        SET
          nama = $1,
          nip = $2,
          nuptk = $3,
          tempat_lahir = $4,
          tanggal_lahir = $5,
          alamat_jalan = $6,
          updated_at = now()
        WHERE id = $7 AND deleted_at IS NULL
        RETURNING ${teacherSelect}
      `,
      [
        nama,
        body.nip ? String(body.nip).trim() : null,
        body.nuptk ? String(body.nuptk).trim() : null,
        body.tempat_lahir ? String(body.tempat_lahir).trim() : null,
        body.tanggal_lahir || null,
        body.alamat_jalan ? String(body.alamat_jalan).trim() : null,
        id,
      ]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Guru tidak ditemukan" },
        { status: 404 }
      )
    }

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "teachers",
      entityId: id,
      description: `Mengubah guru ${result.rows[0].nama}`,
      before: beforeResult.rows[0],
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error updating teacher:", error)
    return NextResponse.json(
      { error: "Failed to update teacher" },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const id = String(body.id || "").trim()

    if (!id) {
      return NextResponse.json(
        { error: "ID guru tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE teachers
        SET deleted_at = NULL, updated_at = now()
        WHERE id = $1 AND deleted_at IS NOT NULL
        RETURNING ${teacherSelect}
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Guru tidak ditemukan" },
        { status: 404 }
      )
    }

    await writeActivityLog({
      pool,
      request,
      action: "reactivate",
      entity: "teachers",
      entityId: id,
      description: `Mengaktifkan kembali guru ${result.rows[0].nama}`,
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error reactivating teacher:", error)
    return NextResponse.json(
      { error: "Failed to reactivate teacher" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json()
    const id = String(body.id || "").trim()

    if (!id) {
      return NextResponse.json(
        { error: "ID guru tidak valid" },
        { status: 400 }
      )
    }

    const beforeResult = await pool.query(
      `SELECT ${teacherSelect} FROM teachers WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    const result = await pool.query(
      `
        UPDATE teachers
        SET deleted_at = now(), updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Guru tidak ditemukan" },
        { status: 404 }
      )
    }

    await writeActivityLog({
      pool,
      request,
      action: "delete",
      entity: "teachers",
      entityId: id,
      description: `Menghapus guru ${beforeResult.rows[0]?.nama || id}`,
      before: beforeResult.rows[0],
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting teacher:", error)
    return NextResponse.json(
      { error: "Failed to delete teacher" },
      { status: 500 }
    )
  }
}
