import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const violationTypeSelect = `
  vt.id,
  vt.name,
  vt.points,
  vt.level,
  vt.category_id,
  c.name AS category_name,
  vt.created_at,
  vt.updated_at,
  vt.deleted_at
`

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT ${violationTypeSelect}
      FROM violation_types vt
      LEFT JOIN categories c ON c.id = vt.category_id
      WHERE vt.deleted_at IS NULL AND c.deleted_at IS NULL
      ORDER BY vt.name ASC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching violation types:", error)
    return NextResponse.json(
      { error: "Failed to fetch violation types" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const name = String(body.name || "").trim()
    const points = Number(body.points)

    if (!name) {
      return NextResponse.json(
        { error: "Nama pelanggaran wajib diisi" },
        { status: 400 }
      )
    }

    if (Number.isNaN(points)) {
      return NextResponse.json(
        { error: "Poin wajib berupa angka" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        INSERT INTO violation_types (name, points, level, category_id)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `,
      [
        name,
        points,
        body.level || null,
        body.category_id ? Number(body.category_id) : null,
      ]
    )

    const created = await pool.query(
      `
        SELECT ${violationTypeSelect}
        FROM violation_types vt
        LEFT JOIN categories c ON c.id = vt.category_id
        WHERE vt.id = $1
      `,
      [result.rows[0].id]
    )

    return NextResponse.json(created.rows[0], { status: 201 })
  } catch (error) {
    console.error("Error creating violation type:", error)
    return NextResponse.json(
      { error: "Failed to create violation type" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)
    const name = String(body.name || "").trim()
    const points = Number(body.points)

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID pelanggaran tidak valid" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Nama pelanggaran wajib diisi" },
        { status: 400 }
      )
    }

    if (Number.isNaN(points)) {
      return NextResponse.json(
        { error: "Poin wajib berupa angka" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE violation_types
        SET
          name = $1,
          points = $2,
          level = $3,
          category_id = $4,
          updated_at = now()
        WHERE id = $5 AND deleted_at IS NULL
        RETURNING id
      `,
      [
        name,
        points,
        body.level || null,
        body.category_id ? Number(body.category_id) : null,
        id,
      ]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Jenis pelanggaran tidak ditemukan" },
        { status: 404 }
      )
    }

    const updated = await pool.query(
      `
        SELECT ${violationTypeSelect}
        FROM violation_types vt
        LEFT JOIN categories c ON c.id = vt.category_id
        WHERE vt.id = $1
      `,
      [id]
    )

    return NextResponse.json(updated.rows[0])
  } catch (error) {
    console.error("Error updating violation type:", error)
    return NextResponse.json(
      { error: "Failed to update violation type" },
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
        { error: "ID pelanggaran tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE violation_types
        SET deleted_at = now(), updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Jenis pelanggaran tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting violation type:", error)
    return NextResponse.json(
      { error: "Failed to delete violation type" },
      { status: 500 }
    )
  }
}
