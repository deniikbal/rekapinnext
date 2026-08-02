CREATE TABLE IF NOT EXISTS surat_perjanjian (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL,
  student_name TEXT NOT NULL,
  student_class TEXT NOT NULL DEFAULT '',
  initial_points INT NOT NULL DEFAULT 0,
  max_points INT NOT NULL DEFAULT 10,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  notes TEXT NULL,
  created_by_id TEXT NULL,
  created_by_name TEXT NULL,
  created_by_email TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_surat_perjanjian_student_id
ON surat_perjanjian (student_id);

CREATE INDEX IF NOT EXISTS idx_surat_perjanjian_end_date
ON surat_perjanjian (end_date DESC);

CREATE INDEX IF NOT EXISTS idx_surat_perjanjian_deleted_at
ON surat_perjanjian (deleted_at);
