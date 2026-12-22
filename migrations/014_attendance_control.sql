-- Kontrol absensi: saklar global aktif/nonaktif + daftar tanggal tanpa absen.
-- Berbeda dari hari libur: dipakai saat sekolah tetap ada kegiatan tetapi
-- memang tidak ada form absen yang dibuka.
ALTER TABLE attendance_settings
  ADD COLUMN IF NOT EXISTS is_attendance_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE attendance_settings
  ADD COLUMN IF NOT EXISTS attendance_inactive_note TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS attendance_off_days (
  id BIGSERIAL PRIMARY KEY,
  off_date DATE NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_by_name TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('Asia/Jakarta', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('Asia/Jakarta', now()),
  deleted_at TIMESTAMPTZ NULL,
  CONSTRAINT attendance_off_days_unique_date UNIQUE (off_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_off_days_date
  ON attendance_off_days (off_date);
