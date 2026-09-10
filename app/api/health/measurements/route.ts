import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { ensureHealthTables } from "@/lib/server/health"

// GET /api/health/measurements?period_id=X&classroom_id=Y
// GET /api/health/measurements?period_id=X (all)
export async function GET(request: NextRequest) {
  try {
    await ensureHealthTables()
    const periodId = Number(request.nextUrl.searchParams.get("period_id"))
    const classroomId = request.nextUrl.searchParams.get("classroom_id")

    if (!periodId) {
      return NextResponse.json({ error: "period_id wajib" }, { status: 400 })
    }

    let query = `
      SELECT
        hm.id,
        hm.student_id,
        s.name AS student_name,
        s.nis,
        s.classroom_id,
        c.name AS classroom_name,
        hm.weight_kg::text,
        hm.waist_cm::text,
        hm.measured_by_student_id,
        hm.measured_at
      FROM health_measurements hm
      JOIN students s ON s.id = hm.student_id AND s.deleted_at IS NULL
      LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
      WHERE hm.period_id = $1
    `
    const params: unknown[] = [periodId]

    if (classroomId) {
      query += ` AND s.classroom_id = $2`
      params.push(Number(classroomId))
    }
    query += ` ORDER BY c.name, s.name`

    const r = await pool.query(query, params)
    return NextResponse.json(r.rows)
  } catch (e) {
    console.error("GET /api/health/measurements", e)
    return NextResponse.json({ error: "Gagal memuat data" }, { status: 500 })
  }
}

// POST /api/health/measurements — body: { period_id, entries: [{ student_id, weight_kg, waist_cm, measured_by_student_id }] }
// Guard: pengisi harus sekretaris/osis di kelas siswi target, dan tanggal
// hari ini (WIB) harus masuk rentang periode.
export async function POST(request: NextRequest) {
  try {
    await ensureHealthTables()
    const body = await request.json()
    const periodId = Number(body.period_id)
    const filledBy = Number(body.measured_by_student_id)
    const entries = body.entries as { student_id: number; weight_kg: number; waist_cm: number }[]

    if (!periodId || !filledBy || !entries?.length) {
      return NextResponse.json(
        { error: "period_id, measured_by_student_id, dan entries wajib" },
        { status: 400 }
      )
    }

    // Periode harus aktif pada tanggal hari ini (WIB)
    const todayJakarta = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date())
    const p = await pool.query(
      `SELECT id, name, start_date::text, end_date::text
       FROM health_periods
       WHERE id = $1 AND deleted_at IS NULL`,
      [periodId]
    )
    if (!p.rows.length) {
      return NextResponse.json({ error: "Periode tidak ditemukan" }, { status: 404 })
    }
    const period = p.rows[0]
    if (todayJakarta < period.start_date || todayJakarta > period.end_date) {
      return NextResponse.json(
        {
          error: `Pendataan "${period.name}" hanya pada ${period.start_date} s.d. ${period.end_date}. Hari ini ${todayJakarta}.`,
        },
        { status: 403 }
      )
    }

    const results: { student_id: number; ok: boolean; error?: string }[] = []

    for (const entry of entries) {
      try {
        // Cek pengisi: sekretaris/osis di kelas yang sama dengan siswi target
        const auth = await pool.query(
          `SELECT
             s.classroom_id AS target_class,
             f.classroom_id AS filler_class,
             COALESCE(f.organization_role, CASE WHEN f.is_chief THEN 'sekretaris' ELSE 'none' END) AS filler_role
           FROM students s
           JOIN students f ON f.id = $2 AND f.deleted_at IS NULL
           WHERE s.id = $1 AND s.deleted_at IS NULL AND s.gender = 'P'
             AND (s.status = 'aktif' OR s.status IS NULL)
           LIMIT 1`,
          [entry.student_id, filledBy]
        )
        const a = auth.rows[0]
        if (!a) {
          results.push({ student_id: entry.student_id, ok: false, error: "Siswi tidak ditemukan" })
          continue
        }
        if (a.filler_class !== a.target_class) {
          results.push({ student_id: entry.student_id, ok: false, error: "Bukan satu kelas" })
          continue
        }
        if (!String(a.filler_role).includes("sekretaris") && !String(a.filler_role).includes("osis")) {
          results.push({ student_id: entry.student_id, ok: false, error: "Bukan sekretaris/osis kelas" })
          continue
        }

        await pool.query(
          `INSERT INTO health_measurements (period_id, student_id, weight_kg, waist_cm, measured_by_student_id)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (period_id, student_id)
           DO UPDATE SET weight_kg = EXCLUDED.weight_kg, waist_cm = EXCLUDED.waist_cm,
                         measured_by_student_id = EXCLUDED.measured_by_student_id`,
          [periodId, entry.student_id, entry.weight_kg, entry.waist_cm, filledBy]
        )
        results.push({ student_id: entry.student_id, ok: true })
      } catch (e: unknown) {
        results.push({
          student_id: entry.student_id,
          ok: false,
          error: e instanceof Error ? e.message : String(e),
        })
      }
    }

    return NextResponse.json({ results }, { status: 201 })
  } catch (e) {
    console.error("POST /api/health/measurements", e)
    return NextResponse.json({ error: "Gagal simpan data" }, { status: 500 })
  }
}