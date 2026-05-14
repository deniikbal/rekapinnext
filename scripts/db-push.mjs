import { config } from "dotenv"
import pg from "pg"

config({ path: ".env.local" })

const { Pool } = pg

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set")
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const sql = `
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
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at
ON activity_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_actor_id
ON activity_logs (actor_id);

CREATE INDEX IF NOT EXISTS idx_activity_logs_entity
ON activity_logs (entity, entity_id);
`

try {
  await pool.query(sql)
  console.log("Database push complete: activity_logs table is ready.")
} finally {
  await pool.end()
}
