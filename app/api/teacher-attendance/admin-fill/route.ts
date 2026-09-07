import { NextRequest, NextResponse } from "next/server"
import { headers } from "next/headers"
import { pool } from "@/lib/server/db"
import { getHolidayInfo } from "@/lib/server/holidays"
import { auth } from "@/lib/auth"

// Admin override: input rekap guru atas nama sekretaris.
// Skip lock check (untuk eksekusi skenario tutup pending 1 Agt–4 Sept 2026).
// Tetap tolak hari libur / akhir pekan.
//
// Body: { classroom_id, date, filled_by_student_id, entries: [{ teacher_id, status, subject? }] }
//
// Response: { ok: true, count, results: [{ teacher_id, status }] }
export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // better-auth session tidak expose role, query DB
    const roleRes = await pool.query<{ role: string }>(
      `SELECT role FROM "user" WHERE id = $1`,
      [session.user.id]
    )
    const userRole = roleRes.rows[0]?.role
    if (userRole !== "admin") {
      return NextResponse.json(
        { error: "Hanya admin yang boleh input rekap atas nama sekretaris" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const classroomId = Number(body.classroom_id)
    const dateOnly = String(body.date || "").trim().slice(0, 10)
    // filled_by_student_id:
    //   - 0 = admin fill, lookup siswa sekretaris kelas
    //   - >0 = siswa sekretaris spesifik (untuk konsistensi FK)
    let filledBy = Number(body.filled_by_student_id) || 0
    if (filledBy === 0) {
      const secRes = await pool.query<{ id: number }>(
        `SELECT id FROM students
         WHERE classroom_id = $1
           AND organization_role IN ('sekretaris', 'osis,sekretaris')
           AND deleted_at IS NULL
         ORDER BY id ASC
         LIMIT 1`,
        [classroomId]
      )
      if (secRes.rows[0]?.id) {
        filledBy = secRes.rows[0].id
      } else {
        // Fallback: siswa pertama di kelas
        const fb = await pool.query<{ id: number }>(
          `SELECT id FROM students
           WHERE classroom_id = $1 AND deleted_at IS NULL
           ORDER BY id ASC LIMIT 1`,
          [classroomId]
        )
        if (!fb.rows[0]?.id) {
          return NextResponse.json(
            { error: "Tidak ada siswa di kelas ini untuk field filled_by" },
            { status: 400 }
          )
        }
        filledBy = fb.rows[0].id
      }
    }
    const rawEntries: { teacher_id: string; status: string; subject?: string }[] =
      body.entries || []

    if (!classroomId || !dateOnly || !filledBy || !rawEntries.length) {
      return NextResponse.json(
        {
          error: "classroom_id, date, filled_by_student_id, dan entries wajib diisi",
        },
        { status: 400 }
      )
    }

    // Tetap tolak hari libur / akhir pekan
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

    const VALID_STATUSES = new Set(["hadir", "tugas", "tidak_hadir"])
    const byTeacher = new Map<string, { status: string; subject: string }>()
    for (const entry of rawEntries) {
      const teacherId = String(entry.teacher_id || "").trim()
      const status = String(entry.status || "").trim()
      const subject = String(entry.subject || "").trim()
      if (!teacherId || !VALID_STATUSES.has(status)) continue
      byTeacher.set(teacherId, { status, subject })
    }

    if (byTeacher.size === 0) {
      return NextResponse.json(
        { error: "Minimal 1 entry dengan status valid (hadir/tugas/tidak_hadir)" },
        { status: 400 }
      )
    }

    const client = await pool.connect()
    try {
      await client.query("BEGIN")
      const results: { teacher_id: string; status: string }[] = []
      for (const [teacherId, { status, subject }] of byTeacher) {
        const r = await client.query(
          `INSERT INTO teacher_attendances
            (classroom_id, teacher_id, date, status, filled_by, subject, created_at, updated_at)
           VALUES ($1, $2, $3::date, $4, $5, $6, NOW(), NOW())
           ON CONFLICT (classroom_id, teacher_id, date, (COALESCE(subject, '')))
           DO UPDATE SET
             status = EXCLUDED.status,
             filled_by = EXCLUDED.filled_by,
             subject = COALESCE(NULLIF(EXCLUDED.subject, ''), teacher_attendances.subject),
             deleted_at = NULL,
             updated_at = NOW()
           RETURNING id`,
          [classroomId, teacherId, dateOnly, status, filledBy, subject]
        )
        if (r.rows[0]) {
          results.push({ teacher_id: teacherId, status })
        }
      }
      await client.query("COMMIT")
      return NextResponse.json({ ok: true, count: results.length, results })
    } catch (err) {
      await client.query("ROLLBACK")
      throw err
    } finally {
      client.release()
    }
  } catch (error) {
    console.error("Error admin fill teacher attendance:", error)
    return NextResponse.json(
      { error: "Gagal input rekap (admin override)" },
      { status: 500 }
    )
  }
}
