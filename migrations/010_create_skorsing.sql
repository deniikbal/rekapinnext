CREATE TABLE IF NOT EXISTS skorsing (
  id BIGSERIAL PRIMARY KEY,
  siswa_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  tanggal_mulai DATE NOT NULL,
  tanggal_selesai DATE NOT NULL,
  jumlah_poin INTEGER NOT NULL DEFAULT 0,
  alasan TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('Asia/Jakarta', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('Asia/Jakarta', now()),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_skorsing_siswa_id ON skorsing(siswa_id);
CREATE INDEX IF NOT EXISTS idx_skorsing_tanggal_mulai ON skorsing(tanggal_mulai);
CREATE INDEX IF NOT EXISTS idx_skorsing_deleted_at ON skorsing(deleted_at);
