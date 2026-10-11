-- Tambah kolom data siswa yang dipakai kartu pelajar
-- (agama & alamat belum ada di skema sebelumnya)
ALTER TABLE students ADD COLUMN IF NOT EXISTS agama TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS address TEXT;
