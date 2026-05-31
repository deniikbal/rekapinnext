import { headers } from "next/headers"
import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { auth } from "@/lib/auth"

export async function GET() {
  const unauthorized = await requireSession()
  if (unauthorized) return unauthorized

  try {
    await ensureCbtConfigTable()

    const result = await pool.query(`
      SELECT
        c.id,
        c.teacher_id,
        t.nama AS teacher_name,
        c.code,
        c.url,
        c.exit_password,
        c.user_agent,
        c.description,
        c.created_at,
        c.updated_at
      FROM cbt_configs c
      LEFT JOIN teachers t ON t.id = c.teacher_id AND t.deleted_at IS NULL
      ORDER BY c.updated_at DESC, c.created_at DESC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching CBT configs:", error)
    return NextResponse.json(
      { error: "Gagal memuat kode ujian CBT" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const unauthorized = await requireSession()
  if (unauthorized) return unauthorized

  try {
    await ensureCbtConfigTable()

    const body = await request.json()
    const payload = normalizePayload(body)
    const validationError = validatePayload(payload)
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 })
    }

    const result = await pool.query(
      `
        INSERT INTO cbt_configs (code, url, exit_password, user_agent, description)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
      `,
      [
        payload.code,
        payload.url,
        payload.exitPassword,
        payload.userAgent,
        payload.description,
      ]
    )

    const config = await getDashboardCbtConfig(result.rows[0].id)

    return NextResponse.json(config, { status: 201 })
  } catch (error) {
    console.error("Error creating CBT config:", error)
    const message = isUniqueConstraintError(error)
      ? "Kode akses sudah digunakan"
      : "Gagal menyimpan kode ujian CBT"

    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  const unauthorized = await requireSession()
  if (unauthorized) return unauthorized

  try {
    await ensureCbtConfigTable()

    const body = await request.json()
    const id = Number(body.id)
    const payload = normalizePayload(body)
    const validationError = validatePayload(payload)

    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 })
    }

    const result = await pool.query(
      `
        UPDATE cbt_configs
        SET code = $1,
            url = $2,
            exit_password = $3,
            user_agent = $4,
            description = $5,
            updated_at = now()
        WHERE id = $6
        RETURNING id
      `,
      [
        payload.code,
        payload.url,
        payload.exitPassword,
        payload.userAgent,
        payload.description,
        id,
      ]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Kode ujian CBT tidak ditemukan" },
        { status: 404 }
      )
    }

    const config = await getDashboardCbtConfig(result.rows[0].id)

    return NextResponse.json(config)
  } catch (error) {
    console.error("Error updating CBT config:", error)
    const message = isUniqueConstraintError(error)
      ? "Kode akses sudah digunakan"
      : "Gagal memperbarui kode ujian CBT"

    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const unauthorized = await requireSession()
  if (unauthorized) return unauthorized

  try {
    await ensureCbtConfigTable()

    const body = await request.json()
    const id = Number(body.id)

    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    const result = await pool.query(
      `
        DELETE FROM cbt_configs
        WHERE id = $1
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Kode ujian CBT tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting CBT config:", error)
    return NextResponse.json(
      { error: "Gagal menghapus kode ujian CBT" },
      { status: 500 }
    )
  }
}

async function getDashboardCbtConfig(id: number | string) {
  const result = await pool.query(
    `
      SELECT
        c.id,
        c.teacher_id,
        t.nama AS teacher_name,
        c.code,
        c.url,
        c.exit_password,
        c.user_agent,
        c.description,
        c.created_at,
        c.updated_at
      FROM cbt_configs c
      LEFT JOIN teachers t ON t.id = c.teacher_id AND t.deleted_at IS NULL
      WHERE c.id = $1
      LIMIT 1
    `,
    [id]
  )

  return result.rows[0]
}

async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  return null
}

function normalizePayload(body: Record<string, unknown>) {
  return {
    code: String(body.code || "")
      .trim()
      .toUpperCase(),
    url: String(body.url || "").trim(),
    exitPassword: String(body.exitPassword || body.exit_password || "").trim(),
    userAgent: String(body.userAgent || body.user_agent || "").trim(),
    description: String(body.description || "").trim() || null,
  }
}

function validatePayload(payload: ReturnType<typeof normalizePayload>) {
  if (!/^[A-Z0-9]{1,6}$/.test(payload.code)) {
    return "Kode wajib 1-6 karakter alphanumeric uppercase"
  }

  try {
    const url = new URL(payload.url)
    if (!["http:", "https:"].includes(url.protocol)) {
      return "URL ujian harus diawali http:// atau https://"
    }
  } catch {
    return "URL ujian tidak valid"
  }

  if (!payload.exitPassword) {
    return "Password keluar wajib diisi"
  }

  if (!payload.userAgent) {
    return "User-Agent APK wajib diisi"
  }

  return ""
}

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  )
}

async function ensureCbtConfigTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cbt_configs (
      id BIGSERIAL PRIMARY KEY,
      teacher_id UUID NULL REFERENCES teachers(id) ON DELETE SET NULL,
      code VARCHAR(6) NOT NULL UNIQUE,
      url TEXT NOT NULL,
      exit_password TEXT NOT NULL,
      user_agent TEXT NOT NULL DEFAULT 'RekapinCBT/1.0',
      description TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT cbt_configs_code_format CHECK (code ~ '^[A-Z0-9]{1,6}$')
    );

    ALTER TABLE cbt_configs
      ADD COLUMN IF NOT EXISTS teacher_id UUID NULL REFERENCES teachers(id) ON DELETE SET NULL;

    ALTER TABLE cbt_configs
      ADD COLUMN IF NOT EXISTS user_agent TEXT NOT NULL DEFAULT 'RekapinCBT/1.0';

    CREATE INDEX IF NOT EXISTS idx_cbt_configs_code
    ON cbt_configs (code);

    CREATE INDEX IF NOT EXISTS idx_cbt_configs_teacher_id
    ON cbt_configs (teacher_id);
  `)
}
