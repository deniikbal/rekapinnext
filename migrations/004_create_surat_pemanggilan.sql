CREATE TABLE IF NOT EXISTS surat_pemanggilan (
  id BIGSERIAL PRIMARY KEY,
  student_name TEXT NOT NULL,
  student_class TEXT NOT NULL DEFAULT '',
  surat_date TEXT NOT NULL,
  surat_number TEXT NOT NULL,
  drive_file_id TEXT NOT NULL,
  drive_file_name TEXT NOT NULL DEFAULT '',
  created_by_id TEXT NULL,
  created_by_name TEXT NULL,
  created_by_email TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_surat_pemanggilan_created_at
ON surat_pemanggilan (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_surat_pemanggilan_surat_date
ON surat_pemanggilan (surat_date DESC);

CREATE INDEX IF NOT EXISTS idx_surat_pemanggilan_deleted_at
ON surat_pemanggilan (deleted_at);
