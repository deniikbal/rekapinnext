import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const rewardTypeSelect = `
  rt.id,
  rt.name,
  rt.points,
  rt.category_id,
  c.name AS category_name,
  rt.created_at,
  rt.updated_at,
  rt.deleted_at
`

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT ${rewardTypeSelect}
      FROM reward_types rt
      LEFT JOIN categories c ON c.id = rt.category_id
      WHERE rt.deleted_at IS NULL AND c.deleted_at IS NULL
      ORDER BY rt.name ASC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching reward types:", error)
    return NextResponse.json(
      { error: "Failed to fetch reward types" },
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
        { error: "Nama reward wajib diisi" },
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
        INSERT INTO reward_types (name, points, category_id)
        VALUES ($1, $2, $3)
        RETURNING id
      `,
      [name, points, body.category_id ? Number(body.category_id) : null]
    )

    const created = await pool.query(
      `
        SELECT ${rewardTypeSelect}
        FROM reward_types rt
        LEFT JOIN categories c ON c.id = rt.category_id
        WHERE rt.id = $1
      `,
      [result.rows[0].id]
    )

    return NextResponse.json(created.rows[0], { status: 201 })
  } catch (error) {
    console.error("Error creating reward type:", error)
    return NextResponse.json(
      { error: "Failed to create reward type" },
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
        { error: "ID reward tidak valid" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Nama reward wajib diisi" },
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
        UPDATE reward_types
        SET
          name = $1,
          points = $2,
          category_id = $3,
          updated_at = now()
        WHERE id = $4 AND deleted_at IS NULL
        RETURNING id
      `,
      [name, points, body.category_id ? Number(body.category_id) : null, id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Jenis reward tidak ditemukan" },
        { status: 404 }
      )
    }

    const updated = await pool.query(
      `
        SELECT ${rewardTypeSelect}
        FROM reward_types rt
        LEFT JOIN categories c ON c.id = rt.category_id
        WHERE rt.id = $1
      `,
      [id]
    )

    return NextResponse.json(updated.rows[0])
  } catch (error) {
    console.error("Error updating reward type:", error)
    return NextResponse.json(
      { error: "Failed to update reward type" },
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
        { error: "ID reward tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE reward_types
        SET deleted_at = now(), updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Jenis reward tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting reward type:", error)
    return NextResponse.json(
      { error: "Failed to delete reward type" },
      { status: 500 }
    )
  }
}
