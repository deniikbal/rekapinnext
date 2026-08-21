-- Tambah kolom photo_url untuk absen selfie di tabel attendance
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS photo_url TEXT;
