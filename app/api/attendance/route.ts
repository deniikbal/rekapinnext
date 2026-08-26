import { NextRequest, NextResponse } from "next/server"
import type { PoolClient } from "pg"

import { pool } from "@/lib/server/db"

type BulkAttendanceEntry = {
  student_id: number | string
  status: string
}

const attendanceSelect = `
  a.id,
  s.id AS student_id,
  s.name,
  s.nis,
  c.id AS classroom_id,
  c.name AS classroom,
  COALESCE(t.nama, '-') AS homeroom,
  CASE
    WHEN a.status IS NULL THEN 'Belum Absen'
    WHEN lower(a.status) = 'hadir' THEN 'Hadir'
    WHEN lower(a.status) = 'sakit' THEN 'Sakit'
    WHEN lower(a.status) = 'izin' THEN 'Izin'
    WHEN lower(a.status) = 'alfa' THEN 'Alfa'
    ELSE a.status
  END AS status,
  to_char((a.date + interval '7 hours')::date, 'YYYY-MM-DD') AS date,
  CASE
    WHEN a.id IS NULL THEN NULL
    WHEN a.date::time <> time '00:00' THEN to_char(a.date + interval '7 hours', 'HH24:MI')
    ELSE to_char(COALESCE(a.updated_at, a.created_at) AT TIME ZONE 'Asia/Jakarta', 'HH24:MI')
  END AS attendance_time,
  a.created_at,
  a.updated_at,
  a.late_minutes,
  a.latitude,
  a.longitude,
  a.photo_url,
  a.operator_id,
  u.name AS operator_name
`

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const date = searchParams.get("date") || getJakartaDate()

    const result = await pool.query(
      `
        SELECT ${attendanceSelect}
        FROM students s
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        LEFT JOIN teachers t ON t.id = c.teacher_id AND t.deleted_at IS NULL
        LEFT JOIN LATERAL (
          SELECT *
          FROM attendance attendance_row
          WHERE attendance_row.student_id = s.id
            AND (attendance_row.date + interval '7 hours')::date = $1::date
            AND attendance_row.deleted_at IS NULL
          ORDER BY attendance_row.updated_at DESC NULLS LAST, attendance_row.created_at DESC NULLS LAST
          LIMIT 1
        ) a ON true
        LEFT JOIN "user" u ON u.id = a.operator_id
        WHERE s.deleted_at IS NULL AND s.status = 'aktif'
        ORDER BY c.name ASC NULLS LAST, s.name ASC
      `,
      [date]
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching attendance:", error)
    return NextResponse.json(
      { error: "Failed to fetch attendance" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const client = await pool.connect()

  try {
    const body = await request.json()
    const classroomId = Number(body.classroom_id)
    const date = body.date || getJakartaDate()
    const entries: BulkAttendanceEntry[] = Array.isArray(body.entries)
      ? body.entries
      : []

    if (!classroomId || Number.isNaN(classroomId)) {
      return NextResponse.json(
        { error: "Kelas wajib dipilih" },
        { status: 400 }
      )
    }

    if (entries.length === 0) {
      return NextResponse.json(
        { error: "Data absensi tidak boleh kosong" },
        { status: 400 }
      )
    }

    const studentIds = entries.map((entry) => Number(entry.student_id))
    const statuses = entries.map((entry) => String(entry.status || "").trim())

    if (
      studentIds.some((id) => !id || Number.isNaN(id)) ||
      statuses.some((item) => !item)
    ) {
      return NextResponse.json(
        { error: "Data absensi tidak valid" },
        { status: 400 }
      )
    }

    await client.query("BEGIN")

    const students = await client.query(
      `
        SELECT id
        FROM students
        WHERE classroom_id = $1 AND deleted_at IS NULL AND status = 'aktif'
      `,
      [classroomId]
    )
    const allowedStudentIds = new Set(
      students.rows.map((student) => Number(student.id))
    )

    for (const entry of entries) {
      const studentId = Number(entry.student_id)
      const status = String(entry.status || "").trim()
      const dbStatus = normalizeAttendanceStatusForDb(status)

      if (!allowedStudentIds.has(studentId)) continue

      const existing = await client.query(
        `
          SELECT id, status
          FROM attendance
          WHERE student_id = $1 AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL
          ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
          LIMIT 1
        `,
        [studentId, date]
      )

      if (status === "Belum Absen") {
        if (existing.rows[0]?.id) {
          await client.query(
            `
              UPDATE attendance
              SET
                deleted_at = now(),
                updated_at = now()
              WHERE id = $1
            `,
            [existing.rows[0].id]
          )
        }
      } else if (existing.rows[0]?.id) {
        await client.query(
          `
            UPDATE attendance
            SET status = $1, updated_at = now()
            WHERE id = $2
          `,
          [dbStatus, existing.rows[0].id]
        )
      } else {
        try {
          await client.query(
            `
              INSERT INTO attendance (student_id, date, status, created_at, updated_at)
              VALUES ($1, $2::date, $3, now(), now())
            `,
            [studentId, date, dbStatus]
          )
        } catch (insertErr) {
          if (
            insertErr instanceof Error &&
            "code" in insertErr &&
            insertErr.code === "23505"
          ) {
            const retry = await client.query(
              `SELECT id FROM attendance WHERE student_id = $1 AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL LIMIT 1`,
              [studentId, date]
            )
            if (retry.rows[0]?.id) {
              await client.query(
                `UPDATE attendance SET status = $1, updated_at = now() WHERE id = $2`,
                [dbStatus, retry.rows[0].id]
              )
            }
          } else {
            throw insertErr
          }
        }
      }

      if (status.toLowerCase() === "alfa") {
        await createAlfaViolation(client, studentId, date)
      } else if (
        String(existing.rows[0]?.status || "").toLowerCase() === "alfa"
      ) {
        await deleteAlfaViolation(client, studentId, date)
      }
    }

    await client.query("COMMIT")
    return NextResponse.json({ success: true })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error saving bulk attendance:", error)
    return NextResponse.json(
      { error: "Failed to save bulk attendance" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}

export async function PUT(request: NextRequest) {
  const client = await pool.connect()

  try {
    const body = await request.json()
    const studentId = Number(body.student_id)
    const date = body.date || getJakartaDate()
    const status = String(body.status || "").trim()
    const dbStatus = normalizeAttendanceStatusForDb(status)

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    if (!status) {
      return NextResponse.json(
        { error: "Status absensi wajib diisi" },
        { status: 400 }
      )
    }

    await client.query("BEGIN")

    const existing = await client.query(
      `
        SELECT id, status
        FROM attendance
        WHERE student_id = $1 AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL
        ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
        LIMIT 1
      `,
      [studentId, date]
    )

    const lateMinutes =
      body.late_minutes === undefined ? null : Number(body.late_minutes)
    const latitude = body.latitude ? String(body.latitude).trim() : null
    const longitude = body.longitude ? String(body.longitude).trim() : null
    const operatorId = body.operator_id ? String(body.operator_id).trim() : null

    let result

    if (existing.rows[0]?.id) {
      result = await client.query(
        `
          UPDATE attendance
          SET
            status = $1,
            late_minutes = $2,
            latitude = $3,
            longitude = $4,
            operator_id = $5,
            updated_at = now()
          WHERE id = $6
          RETURNING *,
            CASE
              WHEN date::time <> time '00:00' THEN to_char(date + interval '7 hours', 'HH24:MI')
              ELSE to_char(COALESCE(updated_at, created_at) AT TIME ZONE 'Asia/Jakarta', 'HH24:MI')
            END AS attendance_time
        `,
        [
          dbStatus,
          lateMinutes,
          latitude,
          longitude,
          operatorId,
          existing.rows[0].id,
        ]
      )
    } else {
      try {
        result = await client.query(
          `
            INSERT INTO attendance (
              student_id, date, status, late_minutes, latitude, longitude, operator_id, created_at, updated_at
            )
            VALUES ($1, $2::date, $3, $4, $5, $6, $7, now(), now())
            RETURNING *,
              CASE
                WHEN date::time <> time '00:00' THEN to_char(date + interval '7 hours', 'HH24:MI')
                ELSE to_char(COALESCE(updated_at, created_at) AT TIME ZONE 'Asia/Jakarta', 'HH24:MI')
              END AS attendance_time
          `,
          [
            studentId,
            date,
            dbStatus,
            lateMinutes,
            latitude,
            longitude,
            operatorId,
          ]
        )
      } catch (insertErr) {
        if (
          insertErr instanceof Error &&
          "code" in insertErr &&
          insertErr.code === "23505"
        ) {
          const retry = await client.query(
            `SELECT id FROM attendance WHERE student_id = $1 AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL LIMIT 1`,
            [studentId, date]
          )
          if (retry.rows[0]?.id) {
            result = await client.query(
              `
                UPDATE attendance
                SET status = $1, late_minutes = $2, latitude = $3, longitude = $4,
                    operator_id = $5, updated_at = now()
                WHERE id = $6
                RETURNING *,
                  CASE
                    WHEN date::time <> time '00:00' THEN to_char(date + interval '7 hours', 'HH24:MI')
                    ELSE to_char(COALESCE(updated_at, created_at) AT TIME ZONE 'Asia/Jakarta', 'HH24:MI')
                  END AS attendance_time
              `,
              [
                dbStatus,
                lateMinutes,
                latitude,
                longitude,
                operatorId,
                retry.rows[0].id,
              ]
            )
          } else {
            throw insertErr
          }
        } else {
          throw insertErr
        }
      }
    }

    if (dbStatus === "alfa") {
      await createAlfaViolation(client, studentId, date)
    } else if (
      String(existing.rows[0]?.status || "").toLowerCase() === "alfa"
    ) {
      await deleteAlfaViolation(client, studentId, date)
    }

    await client.query("COMMIT")
    return NextResponse.json(result.rows[0])
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error saving attendance:", error)
    return NextResponse.json(
      { error: "Failed to save attendance" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}

export async function DELETE(request: NextRequest) {
  const client = await pool.connect()

  try {
    const body = await request.json()
    const attendanceId = body.id ? String(body.id).trim() : ""
    const studentId = Number(body.student_id)
    const date = body.date || getJakartaDate()

    if (!attendanceId && (!studentId || Number.isNaN(studentId))) {
      return NextResponse.json(
        { error: "ID absensi tidak valid" },
        { status: 400 }
      )
    }

    await client.query("BEGIN")

    const result = attendanceId
      ? await client.query(
          `
            UPDATE attendance
            SET
              deleted_at = now(),
              updated_at = now()
            WHERE id = $1 AND deleted_at IS NULL
            RETURNING id, student_id, status, date
          `,
          [attendanceId]
        )
      : await client.query(
          `
            UPDATE attendance
            SET
              deleted_at = now(),
              updated_at = now()
            WHERE student_id = $1 AND (date + interval '7 hours')::date = $2::date AND deleted_at IS NULL
            RETURNING id, student_id, status, date
          `,
          [studentId, date]
        )

    if (!result.rowCount) {
      await client.query("ROLLBACK")
      return NextResponse.json(
        { error: "Data absensi tidak ditemukan" },
        { status: 404 }
      )
    }

    const deletedAttendance = result.rows[0]
    if (String(deletedAttendance.status || "").toLowerCase() === "alfa") {
      await deleteAlfaViolation(
        client,
        Number(deletedAttendance.student_id),
        deletedAttendance.date
      )
    }

    await client.query("COMMIT")
    return NextResponse.json({ success: true })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error deleting attendance:", error)
    return NextResponse.json(
      { error: "Failed to delete attendance" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}

function normalizeAttendanceStatusForDb(status: string) {
  const value = status.trim().toLowerCase()

  if (["hadir", "sakit", "izin", "alfa"].includes(value)) return value

  return status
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
