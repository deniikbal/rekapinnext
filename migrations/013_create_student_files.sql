-- Berkas/dokumen siswa (KK, akta, ijazah, dll).
-- File fisik disimpan di Google Drive, tabel ini hanya menyimpan metadata
-- dan referensi drive_file_id supaya bisa ditampilkan/diunduh lagi.
CREATE TABLE IF NOT EXISTS student_files (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  category VARCHAR(40) NOT NULL DEFAULT 'lainnya',
  title TEXT NOT NULL DEFAULT '',
  drive_file_id TEXT NOT NULL,
  drive_file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  uploaded_by_id TEXT NULL,
  uploaded_by_name TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_student_files_student_id
  ON student_files (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_files_deleted_at
  ON student_files (deleted_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_student_files_drive_file_id
  ON student_files (drive_file_id);
