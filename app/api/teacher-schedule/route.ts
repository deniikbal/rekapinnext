import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET(request: NextRequest) {
  try {
    const classroomId = request.nextUrl.searchParams.get("classroom_id")

    const whereClause =
      classroomId && classroomId !== "all" ? "AND ts.classroom_id = $1" : ""
    const params: (string | number)[] = []
    if (classroomId && classroomId !== "all") params.push(Number(classroomId))

    const result = await pool.query(
      `
      SELECT
        ts.id,
        ts.classroom_id,
        c.name AS classroom_name,
        ts.teacher_id,
        t.nama AS teacher_name,
        ts.day_of_week,
        ts.subject,
        ts.sort_order
      FROM teacher_schedules ts
      JOIN teachers t ON t.id = ts.teacher_id AND t.deleted_at IS NULL
      JOIN classrooms c ON c.id = ts.classroom_id AND c.deleted_at IS NULL
      WHERE ts.deleted_at IS NULL
        ${whereClause}
      ORDER BY c.name ASC, ts.day_of_week, ts.sort_order ASC, t.nama ASC
      `,
      params
    )

    const isAll = !classroomId || classroomId === "all"

    if (isAll) {
      // Group by classroom → day
      const grouped: Record<
        number,
        {
          classroom_name: string
          schedule: Record<
            number,
            {
              id: number
              teacher_id: string
              teacher_name: string
              subject: string
              sort_order: number
            }[]
          >
        }
      > = {}

      for (const row of result.rows) {
        const cid = row.classroom_id as number
        if (!grouped[cid]) {
          grouped[cid] = { classroom_name: row.classroom_name, schedule: {} }
          for (let d = 1; d <= 7; d++) grouped[cid].schedule[d] = []
        }
        grouped[cid].schedule[row.day_of_week].push({
          id: row.id,
          teacher_id: row.teacher_id,
          teacher_name: row.teacher_name,
          subject: row.subject || "",
          sort_order: row.sort_order,
        })
      }

      return NextResponse.json({ all: true, classrooms: grouped })
    }

    // Single classroom — flat schedule grouped by day
    const schedule: Record<
      number,
      {
        id: number
        teacher_id: string
        teacher_name: string
        subject: string
        sort_order: number
      }[]
    > = {}

    for (let d = 1; d <= 7; d++) schedule[d] = []

    for (const row of result.rows) {
      schedule[row.day_of_week].push({
        id: row.id,
        teacher_id: row.teacher_id,
        teacher_name: row.teacher_name,
        subject: row.subject || "",
        sort_order: row.sort_order,
      })
    }

    return NextResponse.json({ schedule })
  } catch (error) {
    console.error("Error fetching teacher schedule:", error)
    return NextResponse.json(
      { error: "Gagal memuat jadwal guru" },
      { status: 500 }
    )
  }
}

function normalizeSubject(value: string) {
  return value.trim().replace(/\s+/g, " ")
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const classroomId = Number(body.classroom_id)
    const teacherId = String(body.teacher_id || "").trim()
    const dayOfWeek = Number(body.day_of_week)
    const subject = normalizeSubject(String(body.subject || ""))

    if (!classroomId || !teacherId || !dayOfWeek) {
      return NextResponse.json(
        { error: "classroom_id, teacher_id, dan day_of_week wajib diisi" },
        { status: 400 }
      )
    }

    if (dayOfWeek < 1 || dayOfWeek > 7) {
      return NextResponse.json(
        { error: "day_of_week harus antara 1-7" },
        { status: 400 }
      )
    }

    if (!subject) {
      return NextResponse.json(
        { error: "Mata pelajaran wajib diisi" },
        { status: 400 }
      )
    }

    if (subject.length > 100) {
      return NextResponse.json(
        { error: "Mata pelajaran maksimal 100 karakter" },
        { status: 400 }
      )
    }

    const teacherResult = await pool.query(
      `SELECT nama FROM teachers WHERE id = $1 AND deleted_at IS NULL`,
      [teacherId]
    )
    if (!teacherResult.rowCount) {
      return NextResponse.json(
        { error: "Guru tidak ditemukan" },
        { status: 404 }
      )
    }
    const teacherName = (teacherResult.rows[0].nama as string) || ""

    // Same teacher + SAME subject on this day → duplicate (tolak).
    // Same teacher + DIFFERENT subject → izinkan (1 guru 2 mapel di hari sama).
    // Unique key: (classroom_id, teacher_id, day_of_week, subject)
    const existingTeacher = await pool.query(
      `
      SELECT id, subject
      FROM teacher_schedules
      WHERE classroom_id = $1
        AND teacher_id = $2
        AND day_of_week = $3
        AND deleted_at IS NULL
        AND LOWER(COALESCE(subject, '')) = LOWER($4)
      LIMIT 1
      `,
      [classroomId, teacherId, dayOfWeek, subject]
    )

    if (existingTeacher.rowCount) {
      const existingSubject = normalizeSubject(
        String(existingTeacher.rows[0].subject || "")
      )
      return NextResponse.json(
        {
          error: `${teacherName} sudah ada di jadwal untuk mapel ${existingSubject || subject}. Tidak boleh duplikat.`,
          code: "DUPLICATE_TEACHER_SUBJECT",
        },
        { status: 409 }
      )
    }

    // Auto-assign next sort_order for this classroom+day
    const sortResult = await pool.query(
      `SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_sort
       FROM teacher_schedules
       WHERE classroom_id = $1 AND day_of_week = $2 AND deleted_at IS NULL`,
      [classroomId, dayOfWeek]
    )
    const sortOrder = sortResult.rows[0].next_sort

    // Soft-deleted row for same teacher+day+subject: restore with new subject.
    // Unique is (classroom_id, teacher_id, day_of_week, subject) incl. soft-deleted.
    // DO UPDATE only when soft-deleted — never silently overwrite an active row.
    const result = await pool.query(
      `
      INSERT INTO teacher_schedules (classroom_id, teacher_id, day_of_week, subject, sort_order)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (classroom_id, teacher_id, day_of_week, (COALESCE(subject, '')))
        DO UPDATE SET
          subject = EXCLUDED.subject,
          sort_order = EXCLUDED.sort_order,
          deleted_at = NULL,
          updated_at = now()
        WHERE teacher_schedules.deleted_at IS NOT NULL
      RETURNING id, teacher_id, day_of_week, subject, sort_order
      `,
      [classroomId, teacherId, dayOfWeek, subject, sortOrder]
    )

    if (!result.rowCount) {
      // Active conflict slipped past the pre-check (race)
      return NextResponse.json(
        {
          error: "Jadwal sudah ada. Tidak boleh duplikat.",
          code: "DUPLICATE",
        },
        { status: 409 }
      )
    }

    return NextResponse.json({
      id: result.rows[0].id,
      teacher_id: result.rows[0].teacher_id,
      teacher_name: teacherName,
      subject: result.rows[0].subject || "",
      day_of_week: result.rows[0].day_of_week,
      sort_order: result.rows[0].sort_order,
    })
  } catch (error) {
    console.error("Error creating teacher schedule:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan jadwal guru" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)
    const teacherId = body.teacher_id
      ? String(body.teacher_id).trim()
      : undefined
    const subject = body.subject
      ? normalizeSubject(String(body.subject))
      : undefined
    const sortOrder =
      body.sort_order !== undefined ? Number(body.sort_order) : undefined

    if (!id) {
      return NextResponse.json(
        { error: "ID jadwal wajib diisi" },
        { status: 400 }
      )
    }

    const current = await pool.query(
      `SELECT classroom_id, teacher_id, day_of_week, subject
       FROM teacher_schedules
       WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )
    if (!current.rowCount) {
      return NextResponse.json(
        { error: "Jadwal tidak ditemukan" },
        { status: 404 }
      )
    }

    const { classroom_id, day_of_week } = current.rows[0]

    // Effective subject after this edit (new subject if provided, else keep current)
    const effectiveSubject = subject
      ? subject
      : normalizeSubject(String(current.rows[0].subject || ""))

    if (teacherId && teacherId !== current.rows[0].teacher_id) {
      // Conflict only if same teacher+day AND same subject (1 guru 2 mapel diizinkan)
      const conflict = await pool.query(
        `SELECT id FROM teacher_schedules
         WHERE classroom_id = $1 AND teacher_id = $2 AND day_of_week = $3
           AND LOWER(COALESCE(subject, '')) = LOWER($4)
           AND deleted_at IS NULL AND id != $5
         LIMIT 1`,
        [classroom_id, teacherId, day_of_week, effectiveSubject, id]
      )
      if (conflict.rowCount) {
        const t = await pool.query(`SELECT nama FROM teachers WHERE id = $1`, [
          teacherId,
        ])
        return NextResponse.json(
          {
            error: `${t.rows[0]?.nama || "Guru"} sudah dijadwalkan di hari yang sama untuk mapel ${effectiveSubject || "—"}.`,
            code: "DUPLICATE_TEACHER_SUBJECT",
          },
          { status: 409 }
        )
      }
    } else if (subject !== undefined) {
      // Same teacher, subject being changed → check no other row collides
      const conflict = await pool.query(
        `SELECT id FROM teacher_schedules
         WHERE classroom_id = $1 AND teacher_id = $2 AND day_of_week = $3
           AND LOWER(COALESCE(subject, '')) = LOWER($4)
           AND deleted_at IS NULL AND id != $5
         LIMIT 1`,
        [classroom_id, current.rows[0].teacher_id, day_of_week, subject, id]
      )
      if (conflict.rowCount) {
        return NextResponse.json(
          {
            error: `Mapel ${subject} sudah dijadwalkan untuk guru ini di hari yang sama.`,
            code: "DUPLICATE_TEACHER_SUBJECT",
          },
          { status: 409 }
        )
      }
    }

    const sets: string[] = []
    const params: (string | number)[] = []
    let idx = 1

    if (subject !== undefined) {
      if (!subject) {
        return NextResponse.json(
          { error: "Mata pelajaran wajib diisi" },
          { status: 400 }
        )
      }
      if (subject.length > 100) {
        return NextResponse.json(
          { error: "Mata pelajaran maksimal 100 karakter" },
          { status: 400 }
        )
      }
      sets.push(`subject = $${idx++}`)
      params.push(subject)
    }
    if (teacherId) {
      sets.push(`teacher_id = $${idx++}`)
      params.push(teacherId)
    }
    if (sortOrder !== undefined) {
      sets.push(`sort_order = $${idx++}`)
      params.push(sortOrder)
    }

    if (sets.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data yang diubah" },
        { status: 400 }
      )
    }

    sets.push(`updated_at = now()`)
    params.push(id)

    const result = await pool.query(
      `UPDATE teacher_schedules
       SET ${sets.join(", ")}
       WHERE id = $${idx} AND deleted_at IS NULL
       RETURNING id, teacher_id, subject, day_of_week, sort_order`,
      params
    )

    const teacherResult = await pool.query(
      `SELECT nama FROM teachers WHERE id = $1`,
      [result.rows[0].teacher_id]
    )

    return NextResponse.json({
      id: result.rows[0].id,
      teacher_id: result.rows[0].teacher_id,
      teacher_name: teacherResult.rows[0]?.nama || "",
      subject: result.rows[0].subject || "",
      day_of_week: result.rows[0].day_of_week,
      sort_order: result.rows[0].sort_order,
    })
  } catch (error) {
    console.error("Error updating teacher schedule:", error)
    return NextResponse.json(
      { error: "Gagal memperbarui jadwal" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)

    if (!id) {
      return NextResponse.json(
        { error: "ID jadwal wajib diisi" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
      UPDATE teacher_schedules
      SET deleted_at = now(), updated_at = now()
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Jadwal tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting teacher schedule:", error)
    return NextResponse.json(
      { error: "Gagal menghapus jadwal guru" },
      { status: 500 }
    )
  }
}
