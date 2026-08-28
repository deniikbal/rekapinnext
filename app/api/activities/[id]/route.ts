import { NextRequest, NextResponse } from "next/server"
import { unlink } from "fs/promises"
import path from "path"

import { pool } from "@/lib/server/db"
import { requireAdmin, writeActivityLog } from "@/lib/server/activity-log"
import { ensureActivitiesTables } from "@/lib/server/activities"

interface Params {
  params: Promise<{ id: string }>
}

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await ensureActivitiesTables()

    const actor = await requireAdmin(pool)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const activityId = Number(id)

    if (!activityId || Number.isNaN(activityId)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    const activityResult = await pool.query(
      `SELECT id, name, activity_date, is_all_classes
       FROM activities
       WHERE id = $1 AND deleted_at IS NULL`,
      [activityId]
    )

    const activity = activityResult.rows[0]
    if (!activity) {
      return NextResponse.json(
        { error: "Kegiatan tidak ditemukan" },
        { status: 404 }
      )
    }

    const isAllClasses = Boolean(activity.is_all_classes)

    const studentsResult = await pool.query(
      `
      SELECT
        c.id AS classroom_id,
        c.name AS classroom_name,
        jsonb_agg(
          jsonb_build_object(
            'id', s.id,
            'name', s.name,
            'nis', s.nis,
            'status', aa.status
          ) ORDER BY s.name ASC
        ) AS students
      FROM classrooms c
      JOIN students s
        ON s.classroom_id = c.id
        AND s.deleted_at IS NULL
        AND (s.status = 'aktif' OR s.status IS NULL)
      LEFT JOIN activity_attendance aa
        ON aa.student_id = s.id AND aa.activity_id = $1
      WHERE c.deleted_at IS NULL
        AND (
          $2::boolean = true
          OR c.id IN (SELECT classroom_id FROM activity_classrooms WHERE activity_id = $1)
        )
      GROUP BY c.id, c.name
      ORDER BY c.name ASC
      `,
      [activityId, isAllClasses]
    )

    const classrooms = studentsResult.rows.map((row) => ({
      id: Number(row.classroom_id),
      name: row.classroom_name,
      students: row.students,
    }))

    return NextResponse.json({
      activity: {
        id: Number(activity.id),
        name: activity.name,
        activity_date: String(activity.activity_date).slice(0, 10),
        is_all_classes: isAllClasses,
      },
      classrooms,
    })
  } catch (error) {
    console.error("Error fetching activity detail:", error)
    return NextResponse.json(
      { error: "Gagal memuat detail kegiatan" },
      { status: 500 }
    )
  }
}

/**
 * Update kegiatan (edit): name, activity_date, is_all_classes, classroom_ids,
 * start_time, end_time. created_by_id/name tidak berubah (preserve original author).
 */
export async function PUT(request: NextRequest, { params }: Params) {
  const client = await pool.connect()
  try {
    await ensureActivitiesTables()

    const actor = await requireAdmin(pool)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const activityId = Number(id)

    if (!activityId || Number.isNaN(activityId)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    const body = await request.json()
    const name = String(body.name || "").trim()
    const activityDate = String(body.activity_date || "").trim()
    const isAllClasses = body.is_all_classes !== false
    const classroomIds: number[] = Array.isArray(body.classroom_ids)
      ? [
          ...new Set(
            (body.classroom_ids as unknown[])
              .map((v) => Number(v))
              .filter((n: number) => !Number.isNaN(n) && n > 0)
          ),
        ]
      : []
    const uniqueClassroomIds = [...new Set(classroomIds)]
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

    // Validasi kegiatan ada + belum dihapus
    const existing = await client.query(
      `SELECT id FROM activities WHERE id = $1 AND deleted_at IS NULL`,
      [activityId]
    )
    if (!existing.rowCount) {
      return NextResponse.json(
        { error: "Kegiatan tidak ditemukan" },
        { status: 404 }
      )
    }

    await client.query("BEGIN")

    const updateResult = await client.query(
      `UPDATE activities
       SET name = $1,
           activity_date = $2::date,
           is_all_classes = $3,
           start_time = $4,
           end_time = $5,
           updated_at = now()
       WHERE id = $6 AND deleted_at IS NULL
       RETURNING id, name, activity_date, is_all_classes, start_time, end_time`,
      [name, activityDate, isAllClasses, startTime, endTime, activityId]
    )

    if (!isAllClasses && uniqueClassroomIds.length > 0) {
      const valuePlaceholders = uniqueClassroomIds
        .map((_, i) => `($1, $${i + 2})`)
        .join(", ")
      await client.query(
        `DELETE FROM activity_classrooms WHERE activity_id = $1`,
        [activityId]
      )
      await client.query(
        `INSERT INTO activity_classrooms (activity_id, classroom_id)
         VALUES ${valuePlaceholders}`,
        [activityId, ...uniqueClassroomIds]
      )
    } else if (isAllClasses) {
      // is_all_classes: hapus semua assignment
      await client.query(
        `DELETE FROM activity_classrooms WHERE activity_id = $1`,
        [activityId]
      )
    }

    await client.query("COMMIT")

    const updated = updateResult.rows[0]

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "activity",
      entityId: String(updated.id),
      description: `Mengedit kegiatan ${updated.name} (${String(updated.activity_date).slice(0, 10)})`,
    })

    return NextResponse.json({
      ok: true,
      activity: {
        id: Number(updated.id),
        name: updated.name,
        activity_date: String(updated.activity_date).slice(0, 10),
        is_all_classes: Boolean(updated.is_all_classes),
        start_time: updated.start_time
          ? String(updated.start_time).slice(0, 5)
          : null,
        end_time: updated.end_time
          ? String(updated.end_time).slice(0, 5)
          : null,
      },
    })
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error updating activity:", error)
    return NextResponse.json(
      { error: "Gagal mengedit kegiatan" },
      { status: 500 }
    )
  } finally {
    client.release()
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    await ensureActivitiesTables()

    const actor = await requireAdmin(pool)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const activityId = Number(id)

    if (!activityId || Number.isNaN(activityId)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    const result = await pool.query(
      `UPDATE activities
       SET deleted_at = now(), updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, name`,
      [activityId]
    )

    const deleted = result.rows[0]
    if (!deleted) {
      return NextResponse.json(
        { error: "Kegiatan tidak ditemukan" },
        { status: 404 }
      )
    }

    // Hapus semua foto kehadiran terkait dari disk
    const photos = await pool.query(
      `SELECT photo_url FROM activity_attendance WHERE activity_id = $1 AND photo_url IS NOT NULL`,
      [activityId]
    )
    for (const row of photos.rows) {
      try {
        const absPath = path.join(
          process.cwd(),
          "public",
          row.photo_url as string
        )
        await unlink(absPath)
      } catch {
        /* file sudah tidak ada */
      }
    }

    await writeActivityLog({
      pool,
      request,
      action: "delete",
      entity: "activity",
      entityId: String(deleted.id),
      description: `Menghapus kegiatan ${deleted.name}`,
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("Error deleting activity:", error)
    return NextResponse.json(
      { error: "Gagal menghapus kegiatan" },
      { status: 500 }
    )
  }
}
