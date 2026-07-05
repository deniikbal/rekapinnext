CREATE TABLE IF NOT EXISTS bk_reports (
  id SERIAL PRIMARY KEY,
  siswa_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  jam TIME NOT NULL DEFAULT CURRENT_TIME,
  jumlah_poin INTEGER NOT NULL DEFAULT 0,
  deskripsi_masalah TEXT NOT NULL DEFAULT '',
  penanganan TEXT NOT NULL DEFAULT '',
  tindak_lanjut TEXT NOT NULL DEFAULT '',
  keterangan TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('Asia/Jakarta', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('Asia/Jakarta', now()),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bk_reports_siswa_id ON bk_reports(siswa_id);
CREATE INDEX IF NOT EXISTS idx_bk_reports_tanggal ON bk_reports(tanggal);
CREATE INDEX IF NOT EXISTS idx_bk_reports_deleted_at ON bk_reports(deleted_at);
