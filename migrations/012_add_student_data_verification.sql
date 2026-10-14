-- Status "sudah diperiksa" pada pendataan No. HP & Alamat.
-- Dipakai di dashboard /dashboard/pendataan-hp untuk menandai bahwa
-- data seorang siswa sudah diperiksa dan sesuai.
ALTER TABLE students ADD COLUMN IF NOT EXISTS data_verified_at TIMESTAMP;
ALTER TABLE students ADD COLUMN IF NOT EXISTS data_verified_by TEXT;

-- Mempercepat filter "sudah/belum diperiksa" pada dashboard pendataan.
CREATE INDEX IF NOT EXISTS idx_students_data_verified_at
  ON students (data_verified_at);
