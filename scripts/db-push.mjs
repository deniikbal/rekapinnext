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

CREATE TABLE IF NOT EXISTS cbt_configs (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(6) NOT NULL UNIQUE,
  url TEXT NOT NULL,
  exit_password TEXT NOT NULL,
  description TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT cbt_configs_code_format CHECK (code ~ '^[A-Z0-9]{1,6}$')
);

CREATE INDEX IF NOT EXISTS idx_cbt_configs_code
ON cbt_configs (code);

CREATE INDEX IF NOT EXISTS idx_students_nis_active
ON students (nis)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_students_classroom_active
ON students (classroom_id)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_attendance_student_jakarta_date_active
ON attendance (student_id, ((date + interval '7 hours')::date), updated_at DESC, created_at DESC)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_attendance_jakarta_date_active
ON attendance (((date + interval '7 hours')::date), status)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_violations_type_jakarta_date_active
ON violations (violation_type_id, ((date + interval '7 hours')::date))
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_violations_student_jakarta_date_active
ON violations (student_id, ((date + interval '7 hours')::date))
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_rewards_student_jakarta_date_active
ON rewards (student_id, ((date + interval '7 hours')::date))
WHERE deleted_at IS NULL;
`

try {
  await pool.query(sql)
  console.log("Database push complete: activity_logs table is ready.")
} finally {
  await pool.end()
}
