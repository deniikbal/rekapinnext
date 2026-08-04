import { config } from "dotenv"
import pg from "pg"

config({ path: ".env" })
config({ path: ".env.local", override: true })

const { Pool } = pg

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set")
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const sql = `
CREATE TABLE IF NOT EXISTS academic_years (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(20) NOT NULL UNIQUE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ NULL,
  CONSTRAINT academic_years_date_order CHECK (start_date <= end_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_academic_years_one_active
ON academic_years (is_active)
WHERE is_active = true AND deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS student_classroom_history (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES students(id),
  classroom_id BIGINT NULL REFERENCES classrooms(id),
  academic_year_id BIGINT NOT NULL REFERENCES academic_years(id),
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  started_at DATE NOT NULL,
  ended_at DATE NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT student_classroom_history_status_check CHECK (status IN ('active', 'promoted', 'graduated', 'moved')),
  CONSTRAINT student_classroom_history_date_order CHECK (ended_at IS NULL OR started_at <= ended_at),
  CONSTRAINT student_classroom_history_unique_year UNIQUE (student_id, academic_year_id)
);

CREATE INDEX IF NOT EXISTS idx_student_classroom_history_year
ON student_classroom_history (academic_year_id, classroom_id);

CREATE INDEX IF NOT EXISTS idx_student_classroom_history_student
ON student_classroom_history (student_id, academic_year_id);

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

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_student_date_active
ON attendance (student_id, ((date + interval '7 hours')::date))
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

ALTER TABLE violations ADD COLUMN IF NOT EXISTS points INT;
UPDATE violations v SET points = vt.points FROM violation_types vt WHERE v.violation_type_id = vt.id AND v.points IS NULL;

ALTER TABLE rewards ADD COLUMN IF NOT EXISTS points INT;
UPDATE rewards r SET points = rt.points FROM reward_types rt WHERE r.reward_type_id = rt.id AND r.points IS NULL;

DELETE FROM rewards
WHERE id IN (
  SELECT id FROM (
    SELECT id,
      ROW_NUMBER() OVER (
        PARTITION BY student_id, reward_type_id, (date + interval '7 hours')::date
        ORDER BY created_at DESC
      ) AS rn
    FROM rewards
    WHERE deleted_at IS NULL
  ) sub
  WHERE rn > 1
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_rewards_student_type_date_active
ON rewards (student_id, reward_type_id, ((date + interval '7 hours')::date))
WHERE deleted_at IS NULL;
`

try {
  await pool.query(sql)
  console.log(
    "Database push complete: academic years, classroom history, activity logs, and violation points snapshot columns are ready."
  )
} finally {
  await pool.end()
}
