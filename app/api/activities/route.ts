import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { requireAdmin, writeActivityLog } from "@/lib/server/activity-log"
import { ensureActivitiesTables } from "@/lib/server/activities"

/**
 * Absensi Kegiatan — API utama untuk daftar kegiatan & statistik kehadiran.
 * Status kehadiran sederhana: "Hadir" / "Tidak Hadir".
 */

export async function GET() {
  try {
    await ensureActivitiesTables()

    const actor = await requireAdmin(pool)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const result = await pool.query(`
      SELECT
        a.id,
        a.name,
        a.activity_date::text,
        a.is_all_classes,
        a.start_time,
        a.end_time,
        a.created_at,
        COUNT(aa.id) FILTER (WHERE aa.status = 'Hadir')::int AS total_hadir,
        COUNT(aa.id) FILTER (WHERE aa.status = 'Tidak Hadir')::int AS total_tidak_hadir,
        COUNT(aa.id)::int AS total_terisi,
        COALESCE(
          STRING_AGG(DISTINCT c.name, ', ' ORDER BY c.name) FILTER (WHERE c.name IS NOT NULL),
          ''
        ) AS classroom_names,
        COALESCE(
          ARRAY_AGG(DISTINCT ac.classroom_id) FILTER (WHERE ac.classroom_id IS NOT NULL),
          ARRAY[]::bigint[]
        ) AS classroom_ids
      FROM activities a
      LEFT JOIN activity_attendance aa ON aa.activity_id = a.id
      LEFT JOIN activity_classrooms ac ON ac.activity_id = a.id
      LEFT JOIN classrooms c ON c.id = ac.classroom_id AND c.deleted_at IS NULL
      WHERE a.deleted_at IS NULL
      GROUP BY a.id
      ORDER BY a.activity_date DESC, a.id DESC
    `)

    const activities = result.rows.map((row) => ({
      id: Number(row.id),
      name: row.name,
      activity_date: String(row.activity_date).slice(0, 10),
      is_all_classes: Boolean(row.is_all_classes),
      start_time: row.start_time ? String(row.start_time).slice(0, 5) : null,
      end_time: row.end_time ? String(row.end_time).slice(0, 5) : null,
      total_hadir: Number(row.total_hadir),
      total_tidak_hadir: Number(row.total_tidak_hadir),
      total_terisi: Number(row.total_terisi),
      classroom_names: row.classroom_names || "",
      classroom_ids: (row.classroom_ids || []).map((v: unknown) => Number(v)),
    }))

    return NextResponse.json({ activities })
  } catch (error) {
    console.error("Error listing activities:", error)
    return NextResponse.json(
      { error: "Gagal memuat daftar kegiatan" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const client = await pool.connect()
  try {
    await ensureActivitiesTables()

    const actor = await requireAdmin(pool)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const name = String(body.name || "").trim()
    const activityDate = String(body.activity_date || "").trim()
    const isAllClasses = body.is_all_classes !== false
    const classroomIds: number[] = Array.isArray(body.classroom_ids)
      ? body.classroom_ids
          .map(Number)
          .filter((n: number) => !Number.isNaN(n) && n > 0)
      : []
    // Window absen (nullable, format HH:MM 24 jam). NULL = full day.
    const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/
    const startTimeRaw = body.start_time
    const endTimeRaw = body.end_time
    const startTime =
      typeof startTimeRaw === "string" && timeRe.test(startTimeRaw)
        ? startTimeRaw
        : null
    const endTime =
      typeof endTimeRaw === "string" && timeRe.test(endTimeRaw)
        ? endTimeRaw
        : null
    if (startTime && endTime && startTime >= endTime) {
      return NextResponse.json(
        { error: "Jam mulai harus lebih awal dari jam akhir" },
        { status: 400 }
      )
    }

    if (!name) {
      return NextResponse.json(
        { error: "Nama kegiatan wajib diisi" },
        { status: 400 }
      )
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(activityDate)) {
      return NextResponse.json(
        { error: "Tanggal kegiatan tidak valid" },
        { status: 400 }
      )
    }

    if (!isAllClasses && classroomIds.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal satu kelas" },
        { status: 400 }
      )
    }

    await client.query("BEGIN")

    const result = await client.query(
      `INSERT INTO activities (name, activity_date, is_all_classes, start_time, end_time, created_by_id, created_by_name)
       VALUES ($1, $2::date, $3, $4, $5, $6, $7)
       RETURNING id, name, activity_date, is_all_classes, start_time, end_time`,
      [
        name,
        activityDate,
        isAllClasses,
        startTime,
        endTime,
        actor.id,
        actor.name,
      ]
    )

    const created = result.rows[0]

    if (!isAllClasses && classroomIds.length > 0) {
      const valuePlaceholders = classroomIds
        .map((_, i) => `($1, $${i + 2})`)
        .join(", ")
      await client.query(
        `INSERT INTO activity_classrooms (activity_id, classroom_id)
         VALUES ${valuePlaceholders}`,
        [created.id, ...classroomIds]
      )
    }

    await client.query("COMMIT")

    await writeActivityLog({
      pool,
      request,
      action: "create",
      entity: "activity",
      entityId: String(created.id),
      description: `Membuat kegiatan ${name} (${activityDate})`,
    })

    return NextResponse.json({
      ok: true,
      activity: {
        id: Number(created.id),
        name: created.name,
        activity_date: String(created.activity_date).slice(0, 10),
        is_all_classes: Boolean(created.is_all_classes),
        start_time: created.start_time,
        end_time: created.end_time,
      },
    })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error creating activity:", error)
    return NextResponse.json(
      { error: "Gagal membuat kegiatan" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}
