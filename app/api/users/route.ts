import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { hashPassword } from "better-auth/crypto"

import { writeActivityLog } from "@/lib/server/activity-log"

const ALLOWED_ROLES = new Set([
  "admin",
  "guru",
  "guru_bk",
  "kesiswaan",
  "kurikulum",
  "walikelas",
])

function normalizeRole(role: unknown, fallback = "guru") {
  const value = typeof role === "string" ? role.trim().toLowerCase() : ""
  return ALLOWED_ROLES.has(value) ? value : fallback
}

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        id, name, email, email_verified, image, role, created_at, updated_at
      FROM "user"
      ORDER BY name ASC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching users:", error)
    return NextResponse.json(
      { error: "Failed to fetch users" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, email, password, role } = body

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Nama, email, dan password wajib diisi" },
        { status: 400 }
      )
    }

    if (
      role != null &&
      role !== "" &&
      !ALLOWED_ROLES.has(String(role).toLowerCase())
    ) {
      return NextResponse.json({ error: "Role tidak valid" }, { status: 400 })
    }

    const normalizedRole = normalizeRole(role, "guru")
    const id = crypto.randomUUID()
    const hashedPassword = await hashPassword(password)

    const client = await pool.connect()
    try {
      await client.query("BEGIN")

      await client.query(
        `INSERT INTO "user" (id, name, email, email_verified, role, created_at, updated_at) VALUES ($1, $2, $3, true, $4, now(), now())`,
        [id, name, email, normalizedRole]
      )

      const accountId = crypto.randomUUID()
      await client.query(
        `INSERT INTO account (id, account_id, provider_id, user_id, password, created_at, updated_at) VALUES ($1, $2, 'credential', $3, $4, now(), now())`,
        [accountId, id, id, hashedPassword]
      )

      await client.query("COMMIT")

      const result = await pool.query(
        `SELECT id, name, email, email_verified, image, role, created_at, updated_at FROM "user" WHERE id = $1`,
        [id]
      )

      await writeActivityLog({
        pool,
        request,
        action: "create",
        entity: "users",
        entityId: id,
        description: `Membuat user ${result.rows[0].name}`,
        after: result.rows[0],
      })

      return NextResponse.json(result.rows[0], { status: 201 })
    } catch (err) {
      await client.query("ROLLBACK")
      throw err
    } finally {
      client.release()
    }
  } catch (error) {
    console.error("Error creating user:", error)
    return NextResponse.json({ error: "Gagal membuat user" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, name, email, role, password } = body

    if (!id) {
      return NextResponse.json({ error: "ID wajib diisi" }, { status: 400 })
    }

    if (
      role != null &&
      role !== "" &&
      !ALLOWED_ROLES.has(String(role).toLowerCase())
    ) {
      return NextResponse.json({ error: "Role tidak valid" }, { status: 400 })
    }

    const normalizedRole =
      role != null && role !== "" ? normalizeRole(role) : null

    const beforeResult = await pool.query(
      `SELECT id, name, email, email_verified, image, role, created_at, updated_at FROM "user" WHERE id = $1`,
      [id]
    )

    await pool.query(
      `UPDATE "user" SET name = COALESCE($1, name), email = COALESCE($2, email), role = COALESCE($3, role), updated_at = now() WHERE id = $4`,
      [name || null, email || null, normalizedRole, id]
    )

    if (password) {
      const hashedPassword = await hashPassword(password)
      await pool.query(
        `UPDATE account SET password = $1, updated_at = now() WHERE user_id = $2 AND provider_id = 'credential'`,
        [hashedPassword, id]
      )
    }

    const result = await pool.query(
      `SELECT id, name, email, email_verified, image, role, created_at, updated_at FROM "user" WHERE id = $1`,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "User tidak ditemukan" },
        { status: 404 }
      )
    }

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "users",
      entityId: id,
      description: `Mengubah user ${result.rows[0].name}`,
      before: beforeResult.rows[0],
      after: result.rows[0],
      metadata: password ? { password_changed: true } : undefined,
    })

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error updating user:", error)
    return NextResponse.json(
      { error: "Gagal mengupdate user" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json()
    const { id } = body

    if (!id) {
      return NextResponse.json({ error: "ID wajib diisi" }, { status: 400 })
    }

    const beforeResult = await pool.query(
      `SELECT id, name, email, email_verified, image, role, created_at, updated_at FROM "user" WHERE id = $1`,
      [id]
    )

    const result = await pool.query(
      `DELETE FROM "user" WHERE id = $1 RETURNING id`,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "User tidak ditemukan" },
        { status: 404 }
      )
    }

    await writeActivityLog({
      pool,
      request,
      action: "delete",
      entity: "users",
      entityId: id,
      description: `Menghapus user ${beforeResult.rows[0]?.name || id}`,
      before: beforeResult.rows[0],
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting user:", error)
    return NextResponse.json({ error: "Gagal menghapus user" }, { status: 500 })
  }
}
