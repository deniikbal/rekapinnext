import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

const violationSelect = `
  v.id,
  v.student_id,
  s.name AS student_name,
  s.nis,
  c.id AS classroom_id,
  c.name AS classroom,
  v.violation_type_id,
  vt.name AS violation_name,
  COALESCE(v.points, vt.points) AS points,
  vt.level,
  vt.category_id,
  cat.name AS category_name,
  v.date,
  v.created_at,
  v.updated_at,
  v.deleted_at
`

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const date = searchParams.get("date")
    const dateFrom = searchParams.get("date_from")
    const dateTo = searchParams.get("date_to")
    const classroomId = searchParams.get("classroom_id")
    const studentId = searchParams.get("student_id")

    const conditions = [
      "v.deleted_at IS NULL",
      "s.deleted_at IS NULL",
      "s.status = 'aktif'",
    ]
    const values: Array<string | number> = []

    if (studentId) {
      values.push(Number(studentId))
      conditions.push(`v.student_id = $${values.length}`)
    }

    if (date) {
      values.push(date)
      conditions.push(
        `(v.date + interval '7 hours')::date = $${values.length}::date`
      )
    } else {
      if (dateFrom) {
        values.push(dateFrom)
        conditions.push(
          `(v.date + interval '7 hours')::date >= $${values.length}::date`
        )
      }
      if (dateTo) {
        values.push(dateTo)
        conditions.push(
          `(v.date + interval '7 hours')::date <= $${values.length}::date`
        )
      }
    }

    if (classroomId && classroomId !== "all") {
      values.push(Number(classroomId))
      conditions.push(`s.classroom_id = $${values.length}`)
    }

    const result = await pool.query(
      `
        SELECT ${violationSelect}
        FROM violations v
        JOIN students s ON s.id = v.student_id
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        JOIN violation_types vt ON vt.id = v.violation_type_id AND vt.deleted_at IS NULL
        LEFT JOIN categories cat ON cat.id = vt.category_id AND cat.deleted_at IS NULL
        WHERE ${conditions.join(" AND ")}
        ORDER BY v.created_at DESC NULLS LAST, v.date DESC
      `,
      values
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching violations:", error)
    return NextResponse.json(
      { error: "Failed to fetch violations" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const violationTypeId = Number(body.violation_type_id)
    const date = body.date || getJakartaDate()
    const studentIds = Array.isArray(body.student_ids)
      ? body.student_ids.map((id: number | string) => Number(id))
      : []

    if (!violationTypeId || Number.isNaN(violationTypeId)) {
      return NextResponse.json(
        { error: "Jenis pelanggaran wajib dipilih" },
        { status: 400 }
      )
    }

    if (
      studentIds.length === 0 ||
      studentIds.some((id: number) => !id || Number.isNaN(id))
    ) {
      return NextResponse.json(
        { error: "Pilih minimal satu siswa" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        WITH selected_students AS (
          SELECT unnest($1::bigint[]) AS student_id
        )
        INSERT INTO violations (id, student_id, violation_type_id, points, date)
        SELECT
          nextval(pg_get_serial_sequence('violations', 'id')),
          ss.student_id,
          $2,
          vt.points,
          $3::date
        FROM selected_students ss
        JOIN students s ON s.id = ss.student_id AND s.deleted_at IS NULL AND s.status = 'aktif'
        JOIN violation_types vt ON vt.id = $2 AND vt.deleted_at IS NULL
        WHERE NOT EXISTS (
          SELECT 1
          FROM violations v
          WHERE v.student_id = ss.student_id
            AND v.violation_type_id = $2
            AND (v.date + interval '7 hours')::date = $3::date
            AND v.deleted_at IS NULL
        )
        RETURNING id
      `,
      [studentIds, violationTypeId, date]
    )

    return NextResponse.json(
      { success: true, inserted: result.rowCount },
      { status: 201 }
    )
  } catch (error) {
    console.error("Error creating violations:", error)
    return NextResponse.json(
      { error: "Failed to create violations" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)
    const violationTypeId = Number(body.violation_type_id)
    const studentId = Number(body.student_id)
    const date = body.date

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID pelanggaran tidak valid" },
        { status: 400 }
      )
    }

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "Siswa wajib dipilih" },
        { status: 400 }
      )
    }

    if (!violationTypeId || Number.isNaN(violationTypeId)) {
      return NextResponse.json(
        { error: "Jenis pelanggaran wajib dipilih" },
        { status: 400 }
      )
    }

    if (!date) {
      return NextResponse.json(
        { error: "Tanggal wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE violations
        SET
          student_id = $1,
          violation_type_id = $2,
          date = $3::date,
          updated_at = timezone('Asia/Jakarta', now())
        WHERE id = $4 AND deleted_at IS NULL
        RETURNING id
      `,
      [studentId, violationTypeId, date, id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data pelanggaran tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error updating violation:", error)
    return NextResponse.json(
      { error: "Failed to update violation" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json()

    // Bulk: terima ids[] — soft delete sekaligus dalam 1 query
    if (Array.isArray(body.ids)) {
      const ids = body.ids.map((x: unknown) => Number(x)).filter((x: number) => Number.isInteger(x) && x > 0)
      if (!ids.length) {
        return NextResponse.json(
          { error: "Tidak ada ID pelanggaran yang valid" },
          { status: 400 }
        )
      }
      const result = await pool.query(
        `
        UPDATE violations
        SET deleted_at = timezone('Asia/Jakarta', now()), updated_at = timezone('Asia/Jakarta', now())
        WHERE id = ANY($1::int[]) AND deleted_at IS NULL
        RETURNING id
      `,
        [ids]
      )
      return NextResponse.json({ success: true, deleted: result.rowCount })
    }

    const id = Number(body.id)

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID pelanggaran tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE violations
        SET deleted_at = timezone('Asia/Jakarta', now()), updated_at = timezone('Asia/Jakarta', now())
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data pelanggaran tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting violation:", error)
    return NextResponse.json(
      { error: "Failed to delete violation" },
      { status: 500 }
    )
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