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
        const absPath = path.join(process.cwd(), "public", row.photo_url as string)
        await unlink(absPath)
      } catch { /* file sudah tidak ada */ }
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
