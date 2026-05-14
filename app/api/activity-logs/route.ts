import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

import {
  ensureActivityLogsTable,
  getCurrentActor,
  requireAdmin,
  writeActivityLog,
} from "@/lib/server/activity-log"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    if (!body?.action || !body?.entity || !body?.description) {
      return NextResponse.json(
        { error: "action, entity, dan description wajib diisi" },
        { status: 400 }
      )
    }

    await writeActivityLog({
      pool,
      request,
      action: body.action,
      entity: String(body.entity),
      entityId: body.entityId ?? null,
      description: String(body.description),
      metadata: body.metadata,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error creating activity log:", error)
    return NextResponse.json(
      { error: "Gagal mencatat log aktivitas" },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await ensureActivityLogsTable(pool)

    const actor = await getCurrentActor(pool)
    if (!actor?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const isAdmin = actor.role?.toLowerCase() === "admin"
    const body = await request.json()
    const ids = Array.isArray(body?.ids)
      ? body.ids
          .map((id: unknown) => Number(id))
          .filter((id: number) => Number.isInteger(id) && id > 0)
      : []

    if (ids.length === 0) {
      return NextResponse.json({ success: true, read: 0 })
    }

    const result = await pool.query(
      `
        INSERT INTO activity_log_reads (log_id, user_id)
        SELECT logs.id, $2
        FROM activity_logs logs
        WHERE logs.id = ANY($1::bigint[])
          AND ($3::boolean = true OR logs.actor_id = $2)
        ON CONFLICT (log_id, user_id) DO NOTHING
      `,
      [ids, actor.id, isAdmin]
    )

    return NextResponse.json({ success: true, read: result.rowCount ?? 0 })
  } catch (error) {
    console.error("Error marking activity logs as read:", error)
    return NextResponse.json(
      { error: "Gagal menandai log aktivitas" },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    await ensureActivityLogsTable(pool)

    const { searchParams } = new URL(request.url)
    const scope = searchParams.get("scope")
    const mode = searchParams.get("mode")
    const actor =
      scope === "mine" ? await getCurrentActor(pool) : await requireAdmin(pool)

    if (!actor?.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (mode === "unread-count") {
      const unreadResult = await pool.query(
        `
          SELECT COUNT(*)::int AS total
          FROM activity_logs logs
          LEFT JOIN activity_log_reads reads
            ON reads.log_id = logs.id AND reads.user_id = $1
          WHERE reads.log_id IS NULL
            ${scope === "mine" ? "AND logs.actor_id = $2" : ""}
        `,
        scope === "mine" ? [actor.id, actor.id] : [actor.id]
      )

      return NextResponse.json({ total: unreadResult.rows[0]?.total ?? 0 })
    }

    const action = searchParams.get("action")
    const entity = searchParams.get("entity")
    const query = searchParams.get("q")?.trim()
    const requestedLimit = Number(searchParams.get("limit") || 10)
    const requestedPage = Number(searchParams.get("page") || 1)
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(Math.floor(requestedLimit), 1), 100)
      : 10
    const page = Number.isFinite(requestedPage)
      ? Math.max(Math.floor(requestedPage), 1)
      : 1
    const offset = (page - 1) * limit

    const filters: string[] = []
    const values: unknown[] = []

    if (scope === "mine") {
      values.push(actor.id)
      filters.push(`logs.actor_id = $${values.length}`)
    }

    if (action && action !== "all") {
      values.push(action)
      filters.push(`logs.action = $${values.length}`)
    }

    if (entity && entity !== "all") {
      values.push(entity)
      filters.push(`logs.entity = $${values.length}`)
    }

    if (query) {
      values.push(`%${query}%`)
      filters.push(`(
        logs.actor_name ILIKE $${values.length}
        OR logs.actor_email ILIKE $${values.length}
        OR logs.description ILIKE $${values.length}
        OR logs.entity ILIKE $${values.length}
      )`)
    }

    const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : ""

    const countResult = await pool.query(
      `
        SELECT COUNT(*)::int AS total
        FROM activity_logs logs
        ${whereClause}
      `,
      values
    )

    values.push(limit, offset)

    const result = await pool.query(
      `
        SELECT
          logs.id, logs.actor_id, logs.actor_name, logs.actor_email, logs.actor_role,
          logs.action, logs.entity, logs.entity_id, logs.description,
          logs.before_data, logs.after_data, logs.metadata, logs.ip_address, logs.user_agent,
          logs.created_at, reads.read_at IS NOT NULL AS is_read
        FROM activity_logs logs
        LEFT JOIN activity_log_reads reads
          ON reads.log_id = logs.id AND reads.user_id = $${values.length + 1}
        ${whereClause}
        ORDER BY logs.created_at DESC
        LIMIT $${values.length - 1}
        OFFSET $${values.length}
      `,
      [...values, actor.id]
    )

    return NextResponse.json({
      data: result.rows,
      total: countResult.rows[0]?.total ?? 0,
      page,
      limit,
    })
  } catch (error) {
    console.error("Error fetching activity logs:", error)
    return NextResponse.json(
      { error: "Gagal mengambil log aktivitas" },
      { status: 500 }
    )
  }
}
