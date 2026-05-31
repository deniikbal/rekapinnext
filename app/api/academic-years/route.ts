import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { writeActivityLog } from "@/lib/server/activity-log"

const selectSql = `
  id, name, start_date, end_date, is_active, created_at, updated_at, deleted_at,
  (
    SELECT COUNT(*)::int
    FROM student_classroom_history sch
    WHERE sch.academic_year_id = academic_years.id
  ) AS history_count
`

async function ensureTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS academic_years (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(20) NOT NULL UNIQUE,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ NULL,
      CONSTRAINT academic_years_date_order CHECK (start_date <= end_date)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_academic_years_one_active
    ON academic_years (is_active)
    WHERE is_active = true AND deleted_at IS NULL;

    CREATE TABLE IF NOT EXISTS student_classroom_history (
      id BIGSERIAL PRIMARY KEY,
      student_id BIGINT NOT NULL REFERENCES students(id),
      classroom_id BIGINT NULL REFERENCES classrooms(id),
      academic_year_id BIGINT NOT NULL REFERENCES academic_years(id),
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      started_at DATE NOT NULL,
      ended_at DATE NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT student_classroom_history_status_check CHECK (status IN ('active', 'promoted', 'graduated', 'moved')),
      CONSTRAINT student_classroom_history_date_order CHECK (ended_at IS NULL OR started_at <= ended_at),
      CONSTRAINT student_classroom_history_unique_year UNIQUE (student_id, academic_year_id)
    );
  `)
}

function normalizePayload(body: Record<string, unknown>) {
  const name = String(body.name || "").trim()
  const startDate = String(body.start_date || body.startDate || "").trim()
  const endDate = String(body.end_date || body.endDate || "").trim()
  const isActive = Boolean(body.is_active ?? body.isActive)

  return { name, startDate, endDate, isActive }
}

export async function GET() {
  try {
    await ensureTables()
    const result = await pool.query(`
      SELECT ${selectSql}
      FROM academic_years
      WHERE deleted_at IS NULL
      ORDER BY start_date DESC, name DESC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching academic years:", error)
    return NextResponse.json(
      { error: "Gagal memuat tahun ajaran" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const client = await pool.connect()

  try {
    await ensureTables()
    const body = (await request.json()) as Record<string, unknown>
    const payload = normalizePayload(body)

    if (!payload.name) {
      return NextResponse.json(
        { error: "Nama tahun ajaran wajib diisi" },
        { status: 400 }
      )
    }

    if (!payload.startDate || !payload.endDate) {
      return NextResponse.json(
        { error: "Tanggal mulai dan selesai wajib diisi" },
        { status: 400 }
      )
    }

    await client.query("BEGIN")
    if (payload.isActive) {
      await client.query(
        `UPDATE academic_years SET is_active = false, updated_at = now() WHERE deleted_at IS NULL`
      )
    }

    const result = await client.query(
      `
        INSERT INTO academic_years (name, start_date, end_date, is_active)
        VALUES ($1, $2, $3, $4)
        RETURNING ${selectSql}
      `,
      [payload.name, payload.startDate, payload.endDate, payload.isActive]
    )

    await writeActivityLog({
      pool: client as unknown as typeof pool,
      request,
      action: "create",
      entity: "academic_years",
      entityId: result.rows[0].id,
      description: `Membuat tahun ajaran ${result.rows[0].name}`,
      after: result.rows[0],
    })

    await client.query("COMMIT")
    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error creating academic year:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan tahun ajaran" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}

export async function PUT(request: NextRequest) {
  const client = await pool.connect()

  try {
    await ensureTables()
    const body = (await request.json()) as Record<string, unknown>
    const id = Number(body.id)
    const payload = normalizePayload(body)

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID tahun ajaran tidak valid" },
        { status: 400 }
      )
    }

    if (!payload.name || !payload.startDate || !payload.endDate) {
      return NextResponse.json(
        { error: "Nama dan rentang tanggal wajib diisi" },
        { status: 400 }
      )
    }

    await client.query("BEGIN")

    const before = await client.query(
      `SELECT ${selectSql} FROM academic_years WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )

    if (payload.isActive) {
      await client.query(
        `UPDATE academic_years SET is_active = false, updated_at = now() WHERE deleted_at IS NULL AND id <> $1`,
        [id]
      )
    }

    const result = await client.query(
      `
        UPDATE academic_years
        SET name = $1, start_date = $2, end_date = $3, is_active = $4, updated_at = now()
        WHERE id = $5 AND deleted_at IS NULL
        RETURNING ${selectSql}
      `,
      [payload.name, payload.startDate, payload.endDate, payload.isActive, id]
    )

    if (!result.rowCount) {
      await client.query("ROLLBACK")
      return NextResponse.json(
        { error: "Tahun ajaran tidak ditemukan" },
        { status: 404 }
      )
    }

    await writeActivityLog({
      pool: client as unknown as typeof pool,
      request,
      action: "update",
      entity: "academic_years",
      entityId: id,
      description: `Mengubah tahun ajaran ${result.rows[0].name}`,
      before: before.rows[0],
      after: result.rows[0],
    })

    await client.query("COMMIT")
    return NextResponse.json(result.rows[0])
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error updating academic year:", error)
    return NextResponse.json(
      { error: "Gagal memperbarui tahun ajaran" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureTables()
    const body = (await request.json()) as { id?: number | string }
    const id = Number(body.id)

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID tahun ajaran tidak valid" },
        { status: 400 }
      )
    }

    const usage = await pool.query(
      `SELECT COUNT(*)::int AS total FROM student_classroom_history WHERE academic_year_id = $1`,
      [id]
    )

    if (usage.rows[0]?.total > 0) {
      return NextResponse.json(
        {
          error:
            "Tahun ajaran sudah dipakai histori kelas dan tidak bisa dihapus",
        },
        { status: 400 }
      )
    }

    const before = await pool.query(
      `SELECT ${selectSql} FROM academic_years WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )
    const result = await pool.query(
      `UPDATE academic_years SET deleted_at = now(), is_active = false, updated_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Tahun ajaran tidak ditemukan" },
        { status: 404 }
      )
    }

    await writeActivityLog({
      pool,
      request,
      action: "delete",
      entity: "academic_years",
      entityId: id,
      description: `Menghapus tahun ajaran ${before.rows[0]?.name || id}`,
      before: before.rows[0],
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting academic year:", error)
    return NextResponse.json(
      { error: "Gagal menghapus tahun ajaran" },
      { status: 500 }
    )
  }
}
