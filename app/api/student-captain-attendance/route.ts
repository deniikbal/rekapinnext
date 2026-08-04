import { NextRequest, NextResponse } from "next/server"
import type { PoolClient } from "pg"

import { pool } from "@/lib/server/db"

const validStatuses = ["hadir", "sakit", "izin", "alfa"]

export async function POST(request: NextRequest) {
  const client = await pool.connect()

  try {
    const body = await request.json()
    const captainId = Number(body.captain_id)
    const entries: { student_id: number; status: string }[] = body.entries || []
    const date = body.date || getJakartaDate()

    if (!captainId || !entries.length) {
      return NextResponse.json(
        { error: "captain_id dan entries wajib diisi" },
        { status: 400 }
      )
    }

    const captain = await client.query(
      `SELECT id, classroom_id, is_chief FROM students WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [captainId]
    )

    if (!captain.rows[0]?.is_chief) {
      return NextResponse.json(
        { error: "Anda bukan ketua kelas" },
        { status: 403 }
      )
    }

    const classroomId = captain.rows[0].classroom_id
    const today = getJakartaDate()

    // Filter valid entries
    const validEntries = entries
      .map((e) => ({
        student_id: Number(e.student_id),
        status: String(e.status).toLowerCase(),
      }))
      .filter((e) => validStatuses.includes(e.status))

    if (!validEntries.length) {
      return NextResponse.json({ success: true, count: 0 })
    }

    const studentIds = validEntries.map((e) => e.student_id)

    // Batch validate: all students in same classroom
    const validStudents = await client.query(
      `SELECT id FROM students WHERE id = ANY($1::int[]) AND classroom_id = $2 AND deleted_at IS NULL AND (status = 'aktif' OR status IS NULL)`,
      [studentIds, classroomId]
    )
    const validSet = new Set(
      validStudents.rows.map((r: { id: number }) => Number(r.id))
    )

    // Batch check existing attendance
    const existingResult = await client.query(
      `SELECT id, student_id, status FROM attendance WHERE student_id = ANY($1::int[]) AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL`,
      [studentIds, date]
    )
    const existingMap = new Map(
      existingResult.rows.map((r: { id: number; student_id: number }) => [
        Number(r.student_id),
        Number(r.id),
      ])
    )
    const previousStatusMap = new Map(
      existingResult.rows.map(
        (r: { student_id: number; status: string }) => [
          Number(r.student_id),
          r.status,
        ]
      )
    )

    const toUpdate: { id: number; status: string }[] = []
    const toInsert: { student_id: number; status: string }[] = []

    for (const entry of validEntries) {
      if (!validSet.has(entry.student_id)) continue
      const existingId = existingMap.get(entry.student_id)
      if (existingId) {
        toUpdate.push({ id: existingId, status: entry.status })
      } else {
        toInsert.push(entry)
      }
    }

    await client.query("BEGIN")

    // Batch update
    if (toUpdate.length) {
      await client.query(
        `UPDATE attendance AS a SET status = v.status, updated_at = now()
         FROM (VALUES ${toUpdate.map((_, i) => `($${i * 2 + 1}::int, $${i * 2 + 2}::text)`).join(",")}) AS v(id, status)
         WHERE a.id = v.id`,
        toUpdate.flatMap((r) => [r.id, r.status])
      )
    }

    // Batch insert
    if (toInsert.length) {
      const dateExpr =
        date === today
          ? `timezone('UTC', now())`
          : `('${date}'::date + (now() AT TIME ZONE 'Asia/Jakarta')::time) AT TIME ZONE 'Asia/Jakarta'`

      const values = toInsert
        .map(
          (_, i) =>
            `($${i * 2 + 1}::int, ${dateExpr}, $${i * 2 + 2}::text, now(), now())`
        )
        .join(",")
      try {
        await client.query(
          `INSERT INTO attendance (student_id, date, status, created_at, updated_at) VALUES ${values}`,
          toInsert.flatMap((r) => [r.student_id, r.status])
        )
      } catch (insertErr) {
        if (
          insertErr instanceof Error &&
          "code" in insertErr &&
          insertErr.code === "23505"
        ) {
          // Race condition: rollback and retry individually in a new transaction
          await client.query("ROLLBACK")
          await client.query("BEGIN")

          for (const entry of toInsert) {
            await client.query(
              `INSERT INTO attendance (student_id, date, status, created_at, updated_at)
               VALUES ($1, ${dateExpr}, $2, now(), now())
               ON CONFLICT DO NOTHING`,
              [entry.student_id, entry.status]
            )
            await client.query(
              `UPDATE attendance SET status = $1, updated_at = now()
               WHERE student_id = $2 AND (date + interval '7 hours')::date = $3::date AND deleted_at IS NULL`,
              [entry.status, entry.student_id, date]
            )
          }
        } else {
          throw insertErr
        }
      }
    }

    // Sync "Siswa tidak masuk tanpa keterangan" violation with alfa status
    for (const entry of validEntries) {
      if (!validSet.has(entry.student_id)) continue
      if (entry.status === "alfa") {
        await createAlfaViolation(client, entry.student_id, date)
      } else if (
        String(previousStatusMap.get(entry.student_id) || "").toLowerCase() ===
        "alfa"
      ) {
        await deleteAlfaViolation(client, entry.student_id, date)
      }
    }

    await client.query("COMMIT")

    return NextResponse.json({
      success: true,
      count: toUpdate.length + toInsert.length,
    })
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Error captain attendance:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan absensi" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}

async function createAlfaViolation(
  client: PoolClient,
  studentId: number,
  date: string | Date
) {
  await client.query(
    `
      WITH alfa_type AS (
        SELECT id, points
        FROM violation_types
        WHERE deleted_at IS NULL
          AND (
            id = 2
            OR lower(name) LIKE '%tanpa keterangan%'
            OR lower(name) LIKE '%alfa%'
          )
        ORDER BY
          CASE
            WHEN id = 2 THEN 0
            WHEN lower(name) LIKE '%tanpa keterangan%' THEN 1
            ELSE 2
          END,
          id
        LIMIT 1
      )
      INSERT INTO violations (id, student_id, violation_type_id, points, date)
      SELECT
        nextval(pg_get_serial_sequence('violations', 'id')),
        $1,
        alfa_type.id,
        alfa_type.points,
        $2::date
      FROM alfa_type
      WHERE NOT EXISTS (
        SELECT 1
        FROM violations v
        WHERE v.student_id = $1
          AND v.violation_type_id = alfa_type.id
          AND (v.date + interval '7 hours')::date = $2::date
          AND v.deleted_at IS NULL
      )
    `,
    [studentId, date]
  )
}

async function deleteAlfaViolation(
  client: PoolClient,
  studentId: number,
  date: string | Date
) {
  await client.query(
    `
      WITH alfa_type AS (
        SELECT id
        FROM violation_types
        WHERE deleted_at IS NULL
          AND (
            id = 2
            OR lower(name) LIKE '%tanpa keterangan%'
            OR lower(name) LIKE '%alfa%'
          )
        ORDER BY
          CASE
            WHEN id = 2 THEN 0
            WHEN lower(name) LIKE '%tanpa keterangan%' THEN 1
            ELSE 2
          END,
          id
        LIMIT 1
      )
      UPDATE violations v
      SET deleted_at = now(), updated_at = now()
      FROM alfa_type
      WHERE v.student_id = $1
        AND v.violation_type_id = alfa_type.id
        AND (v.date + interval '7 hours')::date = $2::date
        AND v.deleted_at IS NULL
    `,
    [studentId, date]
  )
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}
