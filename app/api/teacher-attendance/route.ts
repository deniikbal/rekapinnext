import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getDayOfWeekFromDate } from "@/lib/utils"
import { getHolidayInfo } from "@/lib/server/holidays"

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
    const dayOfWeek = getDayOfWeekFromDate(dateOnly)

    const result = await pool.query(
      `
      SELECT * FROM (
        SELECT
          ts.id AS schedule_id,
          ts.teacher_id,
          t.nama AS teacher_name,
          COALESCE(ta.subject, ts.subject) AS subject,
          ta.status,
          ta.id AS attendance_id,
          ts.sort_order,
          ROW_NUMBER() OVER (
            PARTITION BY ts.teacher_id
            ORDER BY ts.sort_order ASC, t.nama ASC
          ) AS rn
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
      ) sub
      WHERE rn = 1
      ORDER BY sort_order ASC, teacher_name ASC
      `,
      [classroomId, dayOfWeek, dateOnly]
    )

    return NextResponse.json(result.rows)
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
    const rawEntries: { teacher_id: string; status: string; subject?: string | null }[] =
      body.entries || []

    if (!classroomId || !dateOnly || !filledBy || !rawEntries.length) {
      return NextResponse.json(
        {
          error: "classroom_id, date, filled_by, dan entries wajib diisi",
        },
        { status: 400 }
      )
    }

    // Tolak pengisian pada hari libur / akhir pekan
    const holidayInfo = await getHolidayInfo(dateOnly)
    if (holidayInfo.isHoliday || holidayInfo.isWeekend) {
      return NextResponse.json(
        {
          error: `Tidak dapat mengisi rekap pada hari libur: ${holidayInfo.name || "Hari Libur"}`,
          holiday: true,
        },
        { status: 403 }
      )
    }

    // Tolak kalau ada rekap pending di kelas ini (lock PER KELAS).
    // Hindari loop: 1 query aggregate + EXISTS subquery ringan.
    const LOCK_START = process.env.SCHEDULE_LOCK_START || "2026-08-01"
    const LOCK_END = process.env.SCHEDULE_LOCK_END || "2026-09-04"
    if (dateOnly >= LOCK_START && dateOnly <= LOCK_END) {
      const dow = new Date(dateOnly + "T00:00:00+07:00").getDay()
      // Hanya cek untuk hari kerja (Senin=1..Jumat=5)
      if (dow >= 1 && dow <= 5) {
        const lockRes = await pool.query<{ pending: string }>(
          `WITH pending AS (
             SELECT ts.teacher_id
             FROM teacher_schedules ts
             WHERE ts.classroom_id = $1
               AND ts.day_of_week = $2
               AND ts.deleted_at IS NULL
               AND NOT EXISTS (
                 SELECT 1 FROM teacher_attendances ta
                 WHERE ta.classroom_id = ts.classroom_id
                   AND ta.teacher_id = ts.teacher_id
                   AND ta.date BETWEEN $3::date AND $4::date
                   AND ta.deleted_at IS NULL
               )
           )
           SELECT to_char(count(*), 'FM999999990') AS pending FROM pending`,
          [classroomId, dow, LOCK_START, LOCK_END]
        )
        const pendingCount = Number(lockRes.rows[0]?.pending || 0)
        if (pendingCount > 0) {
          return NextResponse.json(
            {
              error: `Rekap sedang dikunci untuk kelas ini. Ada ${pendingCount} rekap pending 1 Agt–4 Sept 2026. Hubungi admin (Pak Deni).`,
              locked: true,
              pendingCount,
            },
            { status: 423 }
          )
        }
      }
    }

    // Deduplicate by teacher_id + subject — 1 guru 2 mapel = 2 row
    // (1 guru 1 mapel per hari: subject unik per teacher)
    const byTeacherSubject = new Map<string, { status: string; subject: string | null }>()
    for (const entry of rawEntries) {
      const teacherId = String(entry.teacher_id || "").trim()
      const status = String(entry.status || "")
        .trim()
        .toLowerCase()
      const subject = entry.subject
        ? String(entry.subject).trim().replace(/\s+/g, " ")
        : null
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
      const key = `${teacherId}::${(subject || "").toLowerCase()}`
      byTeacherSubject.set(key, { status, subject: subject || null })
    }

    const entries = Array.from(byTeacherSubject.entries()).map(
      ([key, val]) => {
        const teacher_id = key.split("::")[0]
        return { teacher_id, status: val.status, subject: val.subject }
      }
    )

    const dayOfWeek = getDayOfWeekFromDate(dateOnly)
    let savedCount = 0

    for (const entry of entries) {
      // Pakai subject dari request kalau ada; fallback ke teacher_schedules
      let subject: string | null = entry.subject
      if (!subject) {
        const subj = await pool.query(
          `SELECT subject FROM teacher_schedules
           WHERE classroom_id = $1 AND teacher_id = $2
             AND day_of_week = $3 AND deleted_at IS NULL
           LIMIT 1`,
          [classroomId, entry.teacher_id, dayOfWeek]
        )
        subject = subj.rows[0]?.subject ?? null
      }

      const result = await pool.query(
        `
        INSERT INTO teacher_attendances
          (classroom_id, teacher_id, date, status, filled_by, subject)
        VALUES ($1, $2, $3::date, $4, $5, $6)
        ON CONFLICT (classroom_id, teacher_id, date, (COALESCE(subject, '')))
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
    const ids: number[] = Array.isArray(body.ids)
      ? (body.ids as unknown[]).map((x) => Number(x)).filter((n) => !Number.isNaN(n) && n > 0)
      : []

    // Bulk: soft delete sekaligus dalam 1 query
    if (ids.length > 0) {
      const result = await pool.query(
        `UPDATE teacher_attendances
         SET deleted_at = now(), updated_at = now()
         WHERE id = ANY($1::int[]) AND deleted_at IS NULL
         RETURNING id`,
        [ids]
      )
      return NextResponse.json({
        success: true,
        deleted: result.rowCount ?? 0,
      })
    }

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
