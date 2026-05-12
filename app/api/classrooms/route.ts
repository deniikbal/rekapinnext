import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const classroomSelect = `
  c.id, c.name, c.created_at, c.updated_at, c.deleted_at, c.teacher_id, c.wa_group_id,
  COUNT(s.id)::int AS student_count
`

function normalizeWhatsAppTarget(value: unknown) {
  const text = typeof value === "string" ? value.trim() : ""

  if (!text) return null
  if (text.endsWith("@g.us")) return text

  const phone = text.replace(/@s\.whatsapp\.net$/i, "").replace(/[^\d]/g, "")

  if (phone.startsWith("0")) return `62${phone.slice(1)}`
  if (phone.startsWith("8")) return `62${phone}`
  if (phone.startsWith("68")) return `62${phone.slice(1)}`

  return phone || null
}

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT ${classroomSelect}
      FROM classrooms c
      LEFT JOIN students s ON s.classroom_id = c.id AND s.deleted_at IS NULL
      WHERE c.deleted_at IS NULL
      GROUP BY c.id
      ORDER BY c.name ASC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching classrooms:", error)
    return NextResponse.json(
      { error: "Failed to fetch classrooms" },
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
        { error: "Nama kelas wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        INSERT INTO classrooms (name, teacher_id, wa_group_id)
        VALUES ($1, $2, $3)
        RETURNING id, name, created_at, updated_at, deleted_at, teacher_id, wa_group_id, 0::int AS student_count
      `,
      [
        name,
        body.teacher_id ? String(body.teacher_id).trim() : null,
        normalizeWhatsAppTarget(body.wa_group_id),
      ]
    )

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Error creating classroom:", error)
    return NextResponse.json(
      { error: "Failed to create classroom" },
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
        { error: "ID kelas tidak valid" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Nama kelas wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE classrooms c
        SET
          name = $1,
          teacher_id = $2,
          wa_group_id = $3,
          updated_at = now()
        WHERE c.id = $4 AND c.deleted_at IS NULL
        RETURNING
          c.id, c.name, c.created_at, c.updated_at, c.deleted_at, c.teacher_id, c.wa_group_id,
          (
            SELECT COUNT(s.id)::int
            FROM students s
            WHERE s.classroom_id = c.id AND s.deleted_at IS NULL
          ) AS student_count
      `,
      [
        name,
        body.teacher_id ? String(body.teacher_id).trim() : null,
        normalizeWhatsAppTarget(body.wa_group_id),
        id,
      ]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Kelas tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error updating classroom:", error)
    return NextResponse.json(
      { error: "Failed to update classroom" },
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
        { error: "ID kelas tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE classrooms
        SET deleted_at = now(), updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Kelas tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting classroom:", error)
    return NextResponse.json(
      { error: "Failed to delete classroom" },
      { status: 500 }
    )
  }
}
