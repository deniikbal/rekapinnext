import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const categorySelect = `
  id, name, created_at, updated_at, deleted_at
`

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT ${categorySelect}
      FROM categories
      WHERE deleted_at IS NULL
      ORDER BY name ASC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching categories:", error)
    return NextResponse.json(
      { error: "Failed to fetch categories" },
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
        { error: "Nama kategori wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        INSERT INTO categories (name)
        VALUES ($1)
        RETURNING ${categorySelect}
      `,
      [name]
    )

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Error creating category:", error)
    return NextResponse.json(
      { error: "Failed to create category" },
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
        { error: "ID kategori tidak valid" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Nama kategori wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE categories
        SET name = $1, updated_at = now()
        WHERE id = $2 AND deleted_at IS NULL
        RETURNING ${categorySelect}
      `,
      [name, id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Kategori tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error updating category:", error)
    return NextResponse.json(
      { error: "Failed to update category" },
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
        { error: "ID kategori tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE categories
        SET deleted_at = now(), updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Kategori tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting category:", error)
    return NextResponse.json(
      { error: "Failed to delete category" },
      { status: 500 }
    )
  }
}
