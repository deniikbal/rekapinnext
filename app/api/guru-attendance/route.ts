import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const classroomId = request.nextUrl.searchParams.get("classroom_id")
    const date = request.nextUrl.searchParams.get("date") || getJakartaDate()

    if (!classroomId) {
      return NextResponse.json({ error: "classroom_id wajib" }, { status: 400 })
    }

    const result = await pool.query(
      `SELECT s.id, s.name, s.nis, a.status, 
        CASE
          WHEN a.date IS NULL THEN NULL
          WHEN a.date::time <> time '00:00' THEN to_char(a.date + interval '7 hours', 'HH24:MI')
          ELSE to_char(COALESCE(a.updated_at, a.created_at) AT TIME ZONE 'Asia/Jakarta', 'HH24:MI')
        END AS attendance_time
       FROM students s
       LEFT JOIN LATERAL (
         SELECT status, date, created_at, updated_at FROM attendance
         WHERE student_id = s.id AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL
         ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST LIMIT 1
       ) a ON true
       WHERE s.classroom_id = $1 AND s.deleted_at IS NULL AND (s.status = 'aktif' OR s.status IS NULL)
       ORDER BY s.name ASC`,
      [classroomId, date]
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error guru attendance GET:", error)
    return NextResponse.json({ error: "Gagal memuat data" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const client = await pool.connect()

  try {
    const { student_id, status, date } = await request.json()
    const targetDate = date || getJakartaDate()

    if (!student_id || !status) {
      return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 })
    }

    await client.query("BEGIN")

    const existing = await client.query(
      `SELECT id FROM attendance WHERE student_id = $1 AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL LIMIT 1`,
      [student_id, targetDate]
    )

    if (existing.rows[0]?.id) {
      await client.query(
        `UPDATE attendance SET status = $1, updated_at = now() WHERE id = $2`,
        [status, existing.rows[0].id]
      )
    } else {
      try {
        await client.query(
          `INSERT INTO attendance (student_id, date, status, created_at, updated_at) VALUES ($1, timezone('UTC', now()), $2, now(), now())`,
          [student_id, status]
        )
      } catch (insertErr) {
        if (
          insertErr instanceof Error &&
          "code" in insertErr &&
          insertErr.code === "23505"
        ) {
          const retry = await client.query(
            `SELECT id FROM attendance WHERE student_id = $1 AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL LIMIT 1`,
            [student_id, targetDate]
          )
          if (retry.rows[0]?.id) {
            await client.query(
              `UPDATE attendance SET status = $1, updated_at = now() WHERE id = $2`,
              [status, retry.rows[0].id]
            )
          } else {
            throw insertErr
          }
        } else {
          throw insertErr
        }
      }
    }

    await client.query("COMMIT")

    return NextResponse.json({ success: true })
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("Error guru attendance POST:", error)
    return NextResponse.json({ error: "Gagal menyimpan" }, { status: 500 })
  } finally {
    client.release()
  }
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}
