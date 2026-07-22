import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

const VALID_STATUSES = new Set(["hadir", "tugas", "tidak_hadir"])

export async function GET(request: NextRequest) {
  try {
    const classroomId = request.nextUrl.searchParams.get("classroom_id")
    const date = request.nextUrl.searchParams.get("date")

    if (!classroomId || !date) {
      return NextResponse.json(
        { error: "classroom_id dan date wajib diisi" },
        { status: 400 }
      )
    }

    const dateOnly = String(date || "").slice(0, 10)
    const dayOfWeek = new Date(dateOnly + "T00:00:00+07:00").getDay() || 7

    // DISTINCT ON teacher_id: satu baris per guru (jadwal + status rekap)
    const result = await pool.query(
      `
      SELECT DISTINCT ON (ts.teacher_id)
        ts.id AS schedule_id,
        ts.teacher_id,
        t.nama AS teacher_name,
        COALESCE(ta.subject, ts.subject) AS subject,
        ta.status,
        ta.id AS attendance_id
      FROM teacher_schedules ts
      JOIN teachers t ON t.id = ts.teacher_id AND t.deleted_at IS NULL
      LEFT JOIN teacher_attendances ta
        ON ta.teacher_id = ts.teacher_id
        AND ta.classroom_id = ts.classroom_id
        AND ta.date = $3::date
        AND ta.deleted_at IS NULL
      WHERE ts.classroom_id = $1
        AND ts.day_of_week = $2
        AND ts.deleted_at IS NULL
      ORDER BY ts.teacher_id, t.nama ASC
      `,
      [classroomId, dayOfWeek, dateOnly]
    )

    // Sort by name for UI (DISTINCT ON requires order by teacher_id first)
    const rows = [...result.rows].sort((a, b) =>
      String(a.teacher_name || "").localeCompare(
        String(b.teacher_name || ""),
        "id"
      )
    )

    return NextResponse.json(rows)
  } catch (error) {
    console.error("Error fetching teacher attendance:", error)
    return NextResponse.json(
      { error: "Gagal memuat rekap guru" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const classroomId = Number(body.classroom_id)
    const dateOnly = String(body.date || "")
      .trim()
      .slice(0, 10)
    const filledBy = Number(body.filled_by)
    const rawEntries: { teacher_id: string; status: string }[] =
      body.entries || []

    if (!classroomId || !dateOnly || !filledBy || !rawEntries.length) {
      return NextResponse.json(
        {
          error: "classroom_id, date, filled_by, dan entries wajib diisi",
        },
        { status: 400 }
      )
    }

    // Deduplicate by teacher_id: last status wins — one teacher, one status per day
    const byTeacher = new Map<string, string>()
    for (const entry of rawEntries) {
      const teacherId = String(entry.teacher_id || "").trim()
      const status = String(entry.status || "")
        .trim()
        .toLowerCase()
      if (!teacherId) {
        return NextResponse.json(
          { error: "teacher_id wajib diisi pada setiap entry" },
          { status: 400 }
        )
      }
      if (!VALID_STATUSES.has(status)) {
        return NextResponse.json(
          {
            error: `Status tidak valid: ${entry.status}. Gunakan: hadir, tugas, tidak_hadir`,
          },
          { status: 400 }
        )
      }
      byTeacher.set(teacherId, status)
    }

    const entries = Array.from(byTeacher.entries()).map(
      ([teacher_id, status]) => ({ teacher_id, status })
    )

    const dayOfWeek = new Date(dateOnly + "T00:00:00+07:00").getDay() || 7
    let savedCount = 0

    for (const entry of entries) {
      const subj = await pool.query(
        `SELECT subject FROM teacher_schedules
         WHERE classroom_id = $1 AND teacher_id = $2
           AND day_of_week = $3 AND deleted_at IS NULL
         LIMIT 1`,
        [classroomId, entry.teacher_id, dayOfWeek]
      )
      const subject = subj.rows[0]?.subject ?? null

      const result = await pool.query(
        `
        INSERT INTO teacher_attendances
          (classroom_id, teacher_id, date, status, filled_by, subject)
        VALUES ($1, $2, $3::date, $4, $5, $6)
        ON CONFLICT (classroom_id, teacher_id, date)
        DO UPDATE SET
          status = EXCLUDED.status,
          filled_by = EXCLUDED.filled_by,
          subject = EXCLUDED.subject,
          deleted_at = NULL,
          updated_at = now()
        RETURNING id, status
        `,
        [
          classroomId,
          entry.teacher_id,
          dateOnly,
          entry.status,
          filledBy,
          subject,
        ]
      )

      if (result.rowCount) savedCount++
    }

    return NextResponse.json({
      count: savedCount,
      message: "Rekap disimpan. Setiap guru hanya punya satu status per hari.",
    })
  } catch (error) {
    console.error("Error saving teacher attendance:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan rekap guru" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)

    if (!id) {
      return NextResponse.json({ error: "ID wajib diisi" }, { status: 400 })
    }

    const result = await pool.query(
      `UPDATE teacher_attendances SET deleted_at = now(), updated_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting teacher attendance:", error)
    return NextResponse.json(
      { error: "Gagal menghapus rekap" },
      { status: 500 }
    )
  }
}
