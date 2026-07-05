import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { Pool } from "pg"

export type ActivityAction =
  | "create"
  | "update"
  | "delete"
  | "export"
  | "login"
  | "reactivate"
  | "other"

type Actor = {
  id: string | null
  name: string | null
  email: string | null
  role: string | null
}

type WriteActivityLogParams = {
  pool: Pool
  request: Request
  action: ActivityAction
  entity: string
  entityId?: string | number | null
  description: string
  before?: unknown
  after?: unknown
  metadata?: unknown
}

let ensured = false

export async function ensureActivityLogsTable(pool: Pool) {
  if (ensured) return

  await pool.query(`
    CREATE TABLE IF NOT EXISTS activity_logs (
      id BIGSERIAL PRIMARY KEY,
      actor_id TEXT NULL,
      actor_name TEXT NULL,
      actor_email TEXT NULL,
      actor_role TEXT NULL,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT NULL,
      description TEXT NOT NULL,
      before_data JSONB NULL,
      after_data JSONB NULL,
      metadata JSONB NULL,
      ip_address TEXT NULL,
      user_agent TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at
    ON activity_logs (created_at DESC)
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_activity_logs_actor_id
    ON activity_logs (actor_id)
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_activity_logs_entity
    ON activity_logs (entity, entity_id)
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS activity_log_reads (
      log_id BIGINT NOT NULL REFERENCES activity_logs(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (log_id, user_id)
    )
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_activity_log_reads_user_id
    ON activity_log_reads (user_id)
  `)

  ensured = true
}

export async function getCurrentActor(
  pool: Pool,
  request?: Request
): Promise<Actor> {
  const session = await auth.api.getSession({
    headers: request?.headers ?? (await headers()),
  })

  if (!session?.user?.id) {
    return { id: null, name: null, email: null, role: null }
  }

  const result = await pool.query(
    `SELECT id, name, email, role FROM "user" WHERE id = $1`,
    [session.user.id]
  )
  const user = result.rows[0]

  return {
    id: user?.id ?? session.user.id,
    name: user?.name ?? session.user.name ?? null,
    email: user?.email ?? session.user.email ?? null,
    role: user?.role ?? null,
  }
}

export async function writeActivityLog({
  pool,
  request,
  action,
  entity,
  entityId,
  description,
  before,
  after,
  metadata,
}: WriteActivityLogParams) {
  try {
    await ensureActivityLogsTable(pool)
    const actor = await getCurrentActor(pool, request)
    const forwardedFor = request.headers.get("x-forwarded-for")
    const ipAddress =
      forwardedFor?.split(",")[0]?.trim() || request.headers.get("x-real-ip")
    const userAgent = request.headers.get("user-agent")

    await pool.query(
      `
        INSERT INTO activity_logs (
          actor_id, actor_name, actor_email, actor_role,
          action, entity, entity_id, description,
          before_data, after_data, metadata, ip_address, user_agent
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11::jsonb, $12, $13)
      `,
      [
        actor.id,
        actor.name,
        actor.email,
        actor.role,
        action,
        entity,
        entityId == null ? null : String(entityId),
        description,
        before === undefined ? null : JSON.stringify(before),
        after === undefined ? null : JSON.stringify(after),
        metadata === undefined ? null : JSON.stringify(metadata),
        ipAddress,
        userAgent,
      ]
    )
  } catch (error) {
    console.error("Error writing activity log:", error)
  }
}

export async function requireAdmin(pool: Pool, request?: Request) {
  const actor = await getCurrentActor(pool, request)

  if (actor.role?.toLowerCase() !== "admin") {
    return null
  }

  return actor
}
