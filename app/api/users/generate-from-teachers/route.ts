import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { hashPassword } from "better-auth/crypto"

import { writeActivityLog } from "@/lib/server/activity-log"

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
}

function makeEmail(name: string, nip: string) {
  const base = slugify(name)
  return `${base}.${nip}@guru.sch.id`
}

export async function GET() {
  try {
    const result = await pool.query(
      `
        SELECT
          t.id,
          t.nama AS name,
          t.nip,
          c.name AS classroom_name,
          CASE WHEN u.id IS NULL THEN false ELSE true END AS has_user
        FROM teachers t
        LEFT JOIN classrooms c ON c.teacher_id = t.id AND c.deleted_at IS NULL
        LEFT JOIN "user" u
          ON u.email LIKE '%.' || t.nip || '@guru.sch.id'
        WHERE t.deleted_at IS NULL
        ORDER BY t.nama ASC
      `
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error listing teachers for user generation:", error)
    return NextResponse.json(
      { error: "Gagal memuat daftar guru" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const teacherIds: string[] = Array.isArray(body.teacher_ids)
      ? body.teacher_ids.map(String)
      : []

    if (teacherIds.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal satu guru" },
        { status: 400 }
      )
    }

    const teachersResult = await pool.query(
      `
        SELECT t.id, t.nama, t.nip
        FROM teachers t
        WHERE t.id = ANY($1::uuid[]) AND t.deleted_at IS NULL
      `,
      [teacherIds]
    )

    if (teachersResult.rows.length === 0) {
      return NextResponse.json(
        { error: "Guru tidak ditemukan" },
        { status: 404 }
      )
    }

    const created: Array<{ id: string; name: string; email: string }> = []
    const skipped: string[] = []
    const client = await pool.connect()

    try {
      await client.query("BEGIN")

      for (const teacher of teachersResult.rows) {
        const name = String(teacher.nama || "")
        const nip = String(teacher.nip || "")
        const email = makeEmail(name, nip)

        const existing = await client.query(
          `SELECT id FROM "user" WHERE email = $1 LIMIT 1`,
          [email]
        )

        if (existing.rowCount) {
          skipped.push(name)
          continue
        }

        const id = crypto.randomUUID()
        const hashedPassword = await hashPassword(nip || "rekapin123")

        await client.query(
          `INSERT INTO "user" (id, name, email, email_verified, role, created_at, updated_at)
           VALUES ($1, $2, $3, true, 'walikelas', now(), now())`,
          [id, name, email]
        )

        const accountId = crypto.randomUUID()
        await client.query(
          `INSERT INTO account (id, account_id, provider_id, user_id, password, created_at, updated_at)
           VALUES ($1, $2, 'credential', $3, $4, now(), now())`,
          [accountId, id, id, hashedPassword]
        )

        created.push({ id, name, email })
      }

      await client.query("COMMIT")

      await writeActivityLog({
        pool,
        request,
        action: "create",
        entity: "users",
        description: `Generate ${created.length} user walikelas dari data guru`,
        after: { created: created.map((c) => c.name) },
      })

      return NextResponse.json({ success: true, created, skipped })
    } catch (err) {
      await client.query("ROLLBACK")
      throw err
    } finally {
      client.release()
    }
  } catch (error) {
    console.error("Error generating users from teachers:", error)
    return NextResponse.json(
      { error: "Gagal generate user walikelas" },
      { status: 500 }
    )
  }
}
