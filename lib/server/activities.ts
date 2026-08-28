import { pool } from "@/lib/server/db"

/**
 * Absensi Kegiatan — memastikan tabel kegiatan & kehadirannya tersedia.
 * Dipanggil dari route API (pola aplikasi: CREATE TABLE IF NOT EXISTS).
 */
export async function ensureActivitiesTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS activities (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      activity_date DATE NOT NULL,
      is_all_classes BOOLEAN NOT NULL DEFAULT true,
      created_by_id TEXT NULL,
      created_by_name TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ NULL
    )
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_activities_date
    ON activities (activity_date DESC)
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_activities_deleted_at
    ON activities (deleted_at)
  `)

  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE activities ADD COLUMN IF NOT EXISTS is_all_classes BOOLEAN NOT NULL DEFAULT true;
    EXCEPTION WHEN duplicate_column THEN null;
    END $$
  `)

  // Window absen (nullable). NULL = kegiatan full-day (default), backend skip validasi.
  // Validasi pakai Asia/Jakarta: server (UTC) + interval '7 hours' -> WIB.
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE activities ADD COLUMN IF NOT EXISTS start_time TIME NULL;
    EXCEPTION WHEN duplicate_column THEN null;
    END $$
  `)
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE activities ADD COLUMN IF NOT EXISTS end_time TIME NULL;
    EXCEPTION WHEN duplicate_column THEN null;
    END $$
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS activity_classrooms (
      activity_id BIGINT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
      classroom_id BIGINT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
      PRIMARY KEY (activity_id, classroom_id)
    )
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS activity_attendance (
      id BIGSERIAL PRIMARY KEY,
      activity_id BIGINT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
      student_id BIGINT NOT NULL REFERENCES students(id),
      status TEXT NOT NULL CHECK (status IN ('Hadir', 'Tidak Hadir')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (activity_id, student_id)
    )
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_activity_attendance_activity
    ON activity_attendance (activity_id)
  `)

  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE activity_attendance ADD COLUMN IF NOT EXISTS photo_url TEXT NULL;
    EXCEPTION WHEN duplicate_column THEN null;
    END $$
  `)
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE activity_attendance ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION NULL;
    EXCEPTION WHEN duplicate_column THEN null;
    END $$
  `)
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE activity_attendance ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION NULL;
    EXCEPTION WHEN duplicate_column THEN null;
    END $$
  `)
}
