import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getCurrentActor } from "@/lib/server/activity-log"

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS surat_perjanjian (
      id BIGSERIAL PRIMARY KEY,
      student_id BIGINT NOT NULL,
      student_name TEXT NOT NULL,
      student_class TEXT NOT NULL DEFAULT '',
      initial_points INT NOT NULL DEFAULT 0,
      max_points INT NOT NULL DEFAULT 10,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      notes TEXT NULL,
      resolution TEXT NULL,
      resolution_date TEXT NULL,
      resolution_reason TEXT NULL,
      created_by_id TEXT NULL,
      created_by_name TEXT NULL,
      created_by_email TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ NULL
    )
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_surat_perjanjian_student_id
    ON surat_perjanjian (student_id)
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_surat_perjanjian_end_date
    ON surat_perjanjian (end_date DESC)
  `)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_surat_perjanjian_deleted_at
    ON surat_perjanjian (deleted_at)
  `)
  // Ensure resolution columns exist on existing tables
  await pool.query(
    `ALTER TABLE surat_perjanjian ADD COLUMN IF NOT EXISTS resolution TEXT NULL`
  )
  await pool.query(
    `ALTER TABLE surat_perjanjian ADD COLUMN IF NOT EXISTS resolution_date TEXT NULL`
  )
  await pool.query(
    `ALTER TABLE surat_perjanjian ADD COLUMN IF NOT EXISTS resolution_reason TEXT NULL`
  )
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

async function requireActor(request: NextRequest) {
  const actor = await getCurrentActor(pool, request)
  const role = actor.role?.toLowerCase()
  const allowed = role === "admin" || role === "kesiswaan" || role === "guru_bk"
  if (!allowed) {
    return null
  }
  return actor
}

const POINT_SUBQUERY = `
  SELECT
    s.id AS student_id,
    COALESCE(vp.total, 0)::int AS violation_points,
    COALESCE(rp.total, 0)::int AS reward_points,
    (COALESCE(vp.total, 0) - COALESCE(rp.total, 0))::int AS current_points
  FROM students s
  LEFT JOIN (
    SELECT v.student_id, SUM(COALESCE(v.points, vt.points))::int AS total
    FROM violations v
    JOIN violation_types vt ON vt.id = v.violation_type_id AND vt.deleted_at IS NULL
    WHERE v.deleted_at IS NULL
    GROUP BY v.student_id
  ) vp ON vp.student_id = s.id
  LEFT JOIN (
    SELECT r.student_id, SUM(COALESCE(r.points, rt.points))::int AS total
    FROM rewards r
    JOIN reward_types rt ON rt.id = r.reward_type_id AND rt.deleted_at IS NULL
    WHERE r.deleted_at IS NULL
    GROUP BY r.student_id
  ) rp ON rp.student_id = s.id
`

export async function GET(request: NextRequest) {
  try {
    await ensureTable()

    const actor = await requireActor(request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const { limit, page, offset } = parsePagination(searchParams)
    const q = searchParams.get("q")?.trim() || ""

    const where = ["sp.deleted_at IS NULL"]
    const params: unknown[] = []
    if (q) {
      params.push(`%${q}%`)
      where.push(
        `(sp.student_name ILIKE $${params.length} OR sp.student_class ILIKE $${params.length})`
      )
    }
    const whereSql = where.join(" AND ")

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM surat_perjanjian sp WHERE ${whereSql}`,
      params
    )

    const result = await pool.query(
      `
        SELECT
          sp.id,
          sp.student_id,
          sp.student_name,
          sp.student_class,
          sp.initial_points,
          sp.max_points,
          sp.start_date,
          sp.end_date,
          sp.notes,
          sp.resolution,
          sp.resolution_date,
          sp.resolution_reason,
          sp.created_at,
          pts.current_points,
          pts.violation_points,
          pts.reward_points
        FROM surat_perjanjian sp
        LEFT JOIN (${POINT_SUBQUERY}) pts ON pts.student_id = sp.student_id
        WHERE ${whereSql}
        ORDER BY sp.end_date DESC, sp.created_at DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
      `,
      [...params, limit, offset]
    )

    return NextResponse.json({
      data: result.rows,
      total: countResult.rows[0].total,
      page,
      limit,
    })
  } catch (error) {
    console.error("Error fetching surat perjanjian:", error)
    return NextResponse.json(
      { error: "Gagal memuat data perjanjian" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureTable()

    const actor = await requireActor(request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const studentId = Number(body.student_id)
    const studentName = String(body.student_name || "").trim()
    const studentClass = String(body.student_class || "").trim()
    const initialPoints = Number(body.initial_points)
    const maxPoints = Number(body.max_points)
    const startDate = String(body.start_date || "").trim()
    const endDate = String(body.end_date || "").trim()
    const notes = String(body.notes || "").trim() || null

    if (!studentId || !studentName || !startDate || !endDate) {
      return NextResponse.json(
        { error: "Data perjanjian tidak lengkap" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        INSERT INTO surat_perjanjian (
          student_id, student_name, student_class, initial_points, max_points,
          start_date, end_date, notes,
          created_by_id, created_by_name, created_by_email
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id, student_id, student_name, student_class, initial_points,
          max_points, start_date, end_date, notes, created_at
      `,
      [
        studentId,
        studentName,
        studentClass,
        initialPoints,
        maxPoints,
        startDate,
        endDate,
        notes,
        actor.id,
        actor.name,
        actor.email,
      ]
    )

    return NextResponse.json({ data: result.rows[0] }, { status: 201 })
  } catch (error) {
    console.error("Error creating surat perjanjian:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan data perjanjian" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureTable()

    const actor = await requireActor(request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const id = Number(body.id)
    const studentName = String(body.student_name || "").trim()
    const studentClass = String(body.student_class || "").trim()
    const initialPoints = Number(body.initial_points)
    const maxPoints = Number(body.max_points)
    const startDate = String(body.start_date || "").trim()
    const endDate = String(body.end_date || "").trim()
    const notes = String(body.notes || "").trim() || null

    if (!id || !studentName || !startDate || !endDate) {
      return NextResponse.json(
        { error: "Data perjanjian tidak lengkap" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE surat_perjanjian
        SET student_name = $2,
            student_class = $3,
            initial_points = $4,
            max_points = $5,
            start_date = $6,
            end_date = $7,
            notes = $8,
            updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id, student_id, student_name, student_class, initial_points,
          max_points, start_date, end_date, notes, updated_at
      `,
      [
        id,
        studentName,
        studentClass,
        initialPoints,
        maxPoints,
        startDate,
        endDate,
        notes,
      ]
    )

    if (!result.rows.length) {
      return NextResponse.json(
        { error: "Data perjanjian tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ data: result.rows[0] })
  } catch (error) {
    console.error("Error updating surat perjanjian:", error)
    return NextResponse.json(
      { error: "Gagal memperbarui data perjanjian" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureTable()

    const actor = await requireActor(request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const id = Number(searchParams.get("id"))

    if (!id) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    const result = await pool.query(
      `
        UPDATE surat_perjanjian
        SET deleted_at = now(), updated_at = now()
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rows.length) {
      return NextResponse.json(
        { error: "Data perjanjian tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("Error deleting surat perjanjian:", error)
    return NextResponse.json(
      { error: "Gagal menghapus data perjanjian" },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await ensureTable()

    const actor = await requireActor(request)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const id = Number(body.id)
    const resolution = String(body.resolution || "").trim()
    const reason = String(body.reason || "").trim()
    const studentId = Number(body.student_id)

    if (
      !id ||
      !resolution ||
      !["dikeluarkan", "dimutasi"].includes(resolution)
    ) {
      return NextResponse.json(
        { error: "Resolusi tidak valid" },
        { status: 400 }
      )
    }

    const current = await pool.query(
      `SELECT id, student_id, student_name, resolution FROM surat_perjanjian WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    if (!current.rows.length) {
      return NextResponse.json(
        { error: "Data perjanjian tidak ditemukan" },
        { status: 404 }
      )
    }

    if (current.rows[0].resolution) {
      return NextResponse.json(
        { error: "Siswa sudah ditindaklanjuti" },
        { status: 409 }
      )
    }

    const today = new Date().toISOString().slice(0, 10)

    // Update surat_perjanjian with resolution
    await pool.query(
      `UPDATE surat_perjanjian
       SET resolution = $2, resolution_date = $3, resolution_reason = $4, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL`,
      [id, resolution, today, reason || null]
    )

    // Update student status
    const studentStatus = resolution === "dimutasi" ? "mutasi" : "keluar"
    const mutationReason =
      reason ||
      (resolution === "dimutasi"
        ? "Melanggar perjanjian pembinaan - dimutasi"
        : "Melanggar perjanjian pembinaan - dikeluarkan")

    await pool.query(
      `UPDATE students
       SET status = $2, mutation_reason = $3, mutation_date = $4, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL`,
      [current.rows[0].student_id, studentStatus, mutationReason, today]
    )

    return NextResponse.json({
      ok: true,
      resolution,
      studentStatus,
      mutationReason,
    })
  } catch (error) {
    console.error("Error resolving surat perjanjian:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan resolusi perjanjian" },
      { status: 500 }
    )
  }
}
