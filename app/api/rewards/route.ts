import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"
import { getCurrentActor } from "@/lib/server/activity-log"

// Catat siapa yang menginput penghargaan (audit).
let actorEnsured = false
async function ensureActorColumns() {
  if (actorEnsured) return
  await pool.query(`
    ALTER TABLE rewards
      ADD COLUMN IF NOT EXISTS created_by_id TEXT,
      ADD COLUMN IF NOT EXISTS created_by_name TEXT,
      ADD COLUMN IF NOT EXISTS created_by_email TEXT
  `)
  actorEnsured = true
}

const rewardSelect = `
  r.id,
  r.student_id,
  s.name AS student_name,
  s.nis,
  c.id AS classroom_id,
  c.name AS classroom,
  r.reward_type_id,
  rt.name AS reward_name,
  COALESCE(r.points, rt.points) AS points,
  rt.category_id,
  cat.name AS category_name,
  r.date,
  r.created_by_name,
  r.created_by_email,
  r.created_at,
  r.updated_at,
  r.deleted_at
`

export async function GET(request: NextRequest) {
  try {
    await ensureActorColumns()
    const { searchParams } = new URL(request.url)
    const date = searchParams.get("date")
    const classroomId = searchParams.get("classroom_id")

    const conditions = [
      "r.deleted_at IS NULL",
      "s.deleted_at IS NULL",
      "s.status = 'aktif'",
    ]
    const values: Array<string | number> = []

    if (date) {
      values.push(date)
      conditions.push(
        `(r.date + interval '7 hours')::date = $${values.length}::date`
      )
    }

    if (classroomId && classroomId !== "all") {
      values.push(Number(classroomId))
      conditions.push(`s.classroom_id = $${values.length}`)
    }

    const result = await pool.query(
      `
        SELECT ${rewardSelect}
        FROM rewards r
        JOIN students s ON s.id = r.student_id
        LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
        JOIN reward_types rt ON rt.id = r.reward_type_id AND rt.deleted_at IS NULL
        LEFT JOIN categories cat ON cat.id = rt.category_id AND cat.deleted_at IS NULL
        WHERE ${conditions.join(" AND ")}
        ORDER BY r.created_at DESC NULLS LAST, r.date DESC
      `,
      values
    )

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching rewards:", error)
    return NextResponse.json(
      { error: "Failed to fetch rewards" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureActorColumns()
    const actor = await getCurrentActor(pool, request)
    const body = await request.json()
    const rewardTypeId = Number(body.reward_type_id)
    const date = body.date || getJakartaDate()
    const studentIds = Array.isArray(body.student_ids)
      ? body.student_ids.map((id: number | string) => Number(id))
      : [Number(body.student_id)]

    if (
      studentIds.length === 0 ||
      studentIds.some((id: number) => !id || Number.isNaN(id))
    ) {
      return NextResponse.json(
        { error: "Pilih minimal satu siswa" },
        { status: 400 }
      )
    }

    if (!rewardTypeId || Number.isNaN(rewardTypeId)) {
      return NextResponse.json(
        { error: "Jenis penghargaan wajib dipilih" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        WITH selected_students AS (
          SELECT unnest($1::bigint[]) AS student_id
        )
        INSERT INTO rewards (student_id, reward_type_id, points, date,
                             created_by_id, created_by_name, created_by_email)
        SELECT ss.student_id, $2, rt.points, $3::date, $4, $5, $6
        FROM selected_students ss
        JOIN students s ON s.id = ss.student_id AND s.deleted_at IS NULL AND (s.status = 'aktif' OR s.status IS NULL)
        JOIN reward_types rt ON rt.id = $2 AND rt.deleted_at IS NULL
        WHERE NOT EXISTS (
          SELECT 1 FROM rewards r2
          WHERE r2.student_id = ss.student_id
            AND r2.reward_type_id = $2
            AND (r2.date + interval '7 hours')::date = $3::date
            AND r2.deleted_at IS NULL
        )
        RETURNING id
      `,
      [studentIds, rewardTypeId, date, actor.id, actor.name, actor.email]
    )

    return NextResponse.json(
      { success: true, inserted: result.rowCount },
      { status: 201 }
    )
  } catch (error) {
    console.error("Error creating reward:", error)
    return NextResponse.json(
      { error: "Failed to create reward" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)
    const studentId = Number(body.student_id)
    const rewardTypeId = Number(body.reward_type_id)
    const date = body.date

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID penghargaan tidak valid" },
        { status: 400 }
      )
    }

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "Siswa wajib dipilih" },
        { status: 400 }
      )
    }

    if (!rewardTypeId || Number.isNaN(rewardTypeId)) {
      return NextResponse.json(
        { error: "Jenis penghargaan wajib dipilih" },
        { status: 400 }
      )
    }

    if (!date) {
      return NextResponse.json(
        { error: "Tanggal wajib diisi" },
        { status: 400 }
      )
    }

    const conflictCheck = await pool.query(
      `
        SELECT 1 FROM rewards
        WHERE student_id = $1
          AND reward_type_id = $2
          AND (date + interval '7 hours')::date = $3::date
          AND id != $4
          AND deleted_at IS NULL
        LIMIT 1
      `,
      [studentId, rewardTypeId, date, id]
    )

    if (conflictCheck.rowCount && conflictCheck.rowCount > 0) {
      return NextResponse.json(
        {
          error:
            "Data penghargaan duplikat: siswa sudah memiliki jenis penghargaan ini pada tanggal yang sama",
        },
        { status: 409 }
      )
    }

    const result = await pool.query(
      `
        UPDATE rewards
        SET
          student_id = $1,
          reward_type_id = $2,
          points = (SELECT points FROM reward_types WHERE id = $2),
          date = $3::date,
          updated_at = timezone('Asia/Jakarta', now())
        WHERE id = $4 AND deleted_at IS NULL
        RETURNING id
      `,
      [studentId, rewardTypeId, date, id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data penghargaan tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error updating reward:", error)
    return NextResponse.json(
      { error: "Failed to update reward" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json()
    const id = Number(body.id)

    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "ID penghargaan tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
        UPDATE rewards
        SET deleted_at = timezone('Asia/Jakarta', now()), updated_at = timezone('Asia/Jakarta', now())
        WHERE id = $1 AND deleted_at IS NULL
        RETURNING id
      `,
      [id]
    )

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Data penghargaan tidak ditemukan" },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting reward:", error)
    return NextResponse.json(
      { error: "Failed to delete reward" },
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
