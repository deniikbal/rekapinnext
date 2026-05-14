import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

import { requireAdmin, writeActivityLog } from "@/lib/server/activity-log"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const activitySelect = `
  id, activity_date, name, description, result_note,
  created_by_id, created_by_name, created_by_email,
  created_at, updated_at, deleted_at
`

async function ensureStudentAffairsActivitiesTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS student_affairs_activities (
      id BIGSERIAL PRIMARY KEY,
      activity_date DATE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      result_note TEXT NOT NULL,
      created_by_id TEXT NULL,
      created_by_name TEXT NULL,
      created_by_email TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ NULL
    )
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_student_affairs_activities_date
    ON student_affairs_activities (activity_date DESC)
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_student_affairs_activities_deleted_at
    ON student_affairs_activities (deleted_at)
  `)
}

function parsePagination(searchParams: URLSearchParams) {
  const requestedLimit = Number(searchParams.get("limit") || 10)
  const requestedPage = Number(searchParams.get("page") || 1)
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(Math.floor(requestedLimit), 1), 100)
    : 10
  const page = Number.isFinite(requestedPage)
    ? Math.max(Math.floor(requestedPage), 1)
    : 1

  return { limit, page, offset: (page - 1) * limit }
}

export async function GET(request: NextRequest) {
  try {
    await ensureStudentAffairsActivitiesTable()

    const actor = await requireAdmin(pool)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const query = searchParams.get("q")?.trim()
    const { limit, page, offset } = parsePagination(searchParams)

    const filters = ["deleted_at IS NULL"]
    const values: unknown[] = []

    if (query) {
      values.push(`%${query}%`)
      filters.push(`(
        name ILIKE $${values.length}
        OR description ILIKE $${values.length}
        OR result_note ILIKE $${values.length}
        OR created_by_name ILIKE $${values.length}
      )`)
    }

    const whereClause = `WHERE ${filters.join(" AND ")}`

    const countResult = await pool.query(
      `
        SELECT COUNT(*)::int AS total
        FROM student_affairs_activities
        ${whereClause}
      `,
      values
    )

    values.push(limit, offset)

    const result = await pool.query(
      `
        SELECT ${activitySelect}
        FROM student_affairs_activities
        ${whereClause}
        ORDER BY activity_date DESC, created_at DESC
        LIMIT $${values.length - 1}
        OFFSET $${values.length}
      `,
      values
    )

    return NextResponse.json({
      data: result.rows,
      total: countResult.rows[0]?.total ?? 0,
      page,
      limit,
    })
  } catch (error) {
    console.error("Error fetching student affairs activities:", error)
    return NextResponse.json(
      { error: "Gagal mengambil kegiatan kesiswaan" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureStudentAffairsActivitiesTable()

    const actor = await requireAdmin(pool, request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const activityDate = String(body.activityDate || "").trim()
    const name = String(body.name || "").trim()
    const description = String(body.description || "").trim()
    const resultNote = String(body.resultNote || "").trim()

    if (!activityDate || !name || !description || !resultNote) {
      return NextResponse.json(
        { error: "Tanggal, nama kegiatan, uraian, dan hasil wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        INSERT INTO student_affairs_activities (
          activity_date, name, description, result_note,
          created_by_id, created_by_name, created_by_email
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING ${activitySelect}
      `,
      [
        activityDate,
        name,
        description,
        resultNote,
        actor.id,
        actor.name,
        actor.email,
      ]
    )

    await writeActivityLog({
      pool,
      request,
      action: "create",
      entity: "student_affairs_activities",
      entityId: result.rows[0].id,
      description: `Menambahkan kegiatan kesiswaan: ${name}`,
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Error creating student affairs activity:", error)
    return NextResponse.json(
      { error: "Gagal membuat kegiatan kesiswaan" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureStudentAffairsActivitiesTable()

    const actor = await requireAdmin(pool, request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const id = Number(body.id)
    const activityDate = String(body.activityDate || "").trim()
    const name = String(body.name || "").trim()
    const description = String(body.description || "").trim()
    const resultNote = String(body.resultNote || "").trim()

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID kegiatan tidak valid" },
        { status: 400 }
      )
    }

    if (!activityDate || !name || !description || !resultNote) {
      return NextResponse.json(
        { error: "Tanggal, nama kegiatan, uraian, dan hasil wajib diisi" },
        { status: 400 }
      )
    }

    const beforeResult = await pool.query(
      `SELECT ${activitySelect} FROM student_affairs_activities WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    if (!beforeResult.rowCount) {
      return NextResponse.json(
        { error: "Kegiatan tidak ditemukan" },
        { status: 404 }
      )
    }

    const result = await pool.query(
      `
        UPDATE student_affairs_activities
        SET activity_date = $1,
            name = $2,
            description = $3,
            result_note = $4,
            updated_at = now()
        WHERE id = $5 AND deleted_at IS NULL
        RETURNING ${activitySelect}
      `,
      [activityDate, name, description, resultNote, id]
    )

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "student_affairs_activities",
      entityId: id,
      description: `Mengubah kegiatan kesiswaan: ${name}`,
      before: beforeResult.rows[0],
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error updating student affairs activity:", error)
    return NextResponse.json(
      { error: "Gagal mengubah kegiatan kesiswaan" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureStudentAffairsActivitiesTable()

    const actor = await requireAdmin(pool, request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const id = Number(body.id)

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID kegiatan tidak valid" },
        { status: 400 }
      )
    }

    const beforeResult = await pool.query(
      `SELECT ${activitySelect} FROM student_affairs_activities WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    if (!beforeResult.rowCount) {
      return NextResponse.json(
        { error: "Kegiatan tidak ditemukan" },
        { status: 404 }
      )
    }

    await pool.query(
      `
        UPDATE student_affairs_activities
        SET deleted_at = now(), updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL
      `,
      [id]
    )

    await writeActivityLog({
      pool,
      request,
      action: "delete",
      entity: "student_affairs_activities",
      entityId: id,
      description: `Menghapus kegiatan kesiswaan: ${beforeResult.rows[0].name}`,
      before: beforeResult.rows[0],
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting student affairs activity:", error)
    return NextResponse.json(
      { error: "Gagal menghapus kegiatan kesiswaan" },
      { status: 500 }
    )
  }
}
