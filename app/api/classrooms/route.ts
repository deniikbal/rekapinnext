import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { writeActivityLog } from "@/lib/server/activity-log"

const classroomSelect = `
  c.id, c.name, c.created_at, c.updated_at, c.deleted_at, c.teacher_id, c.wa_group_id,
  COUNT(s.id)::int AS student_count
`

function normalizeWhatsAppTarget(value: unknown) {
  const text = typeof value === "string" ? value.trim() : ""

  if (!text) return null
  if (text.endsWith("@g.us")) return text
  if (text.endsWith("@s.whatsapp.net")) return text

  const phone = text.replace(/[^\d]/g, "")
  if (!phone) return null

  let cleanPhone = phone
  if (phone.startsWith("0")) {
    cleanPhone = `62${phone.slice(1)}`
  } else if (phone.startsWith("8")) {
    cleanPhone = `62${phone}`
  } else if (phone.startsWith("68")) {
    cleanPhone = `62${phone.slice(1)}`
  }

  return `${cleanPhone}@s.whatsapp.net`
}

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT ${classroomSelect}
      FROM classrooms c
      LEFT JOIN students s ON s.classroom_id = c.id AND s.deleted_at IS NULL AND s.status = 'aktif'
      WHERE c.deleted_at IS NULL
      GROUP BY c.id
      ORDER BY
        -- Natural sort: pisah jadi prefix text + angka supaya "X 2" < "X 10".
        -- "XI MIPA 1" -> prefix "XI MIPA " (text) + angka 1.
        -- Kalau tidak ada angka (mis. nama kelas tanpa nomor), fallback ke name ASC.
        regexp_replace(c.name, '[0-9].*$', ''),
        COALESCE(
          (regexp_match(c.name, '([0-9]+)'))[1]::int,
          0
        ),
        c.name ASC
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

    await writeActivityLog({
      pool,
      request,
      action: "create",
      entity: "classrooms",
      entityId: result.rows[0].id,
      description: `Membuat kelas ${result.rows[0].name}`,
      after: result.rows[0],
    })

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

    const beforeResult = await pool.query(
      `SELECT id, name, teacher_id, wa_group_id, created_at, updated_at, deleted_at FROM classrooms WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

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
            WHERE s.classroom_id = c.id AND s.deleted_at IS NULL AND s.status = 'aktif'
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

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "classrooms",
      entityId: id,
      description: `Mengubah kelas ${result.rows[0].name}`,
      before: beforeResult.rows[0],
      after: result.rows[0],
    })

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

    const beforeResult = await pool.query(
      `SELECT id, name, teacher_id, wa_group_id, created_at, updated_at, deleted_at FROM classrooms WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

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

    await writeActivityLog({
      pool,
      request,
      action: "delete",
      entity: "classrooms",
      entityId: id,
      description: `Menghapus kelas ${beforeResult.rows[0]?.name || id}`,
      before: beforeResult.rows[0],
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting classroom:", error)
    return NextResponse.json(
      { error: "Failed to delete classroom" },
      { status: 500 }
    )
  }
}
