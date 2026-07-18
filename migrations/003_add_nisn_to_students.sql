ALTER TABLE students ADD COLUMN IF NOT EXISTS nisn text;

UPDATE students
SET nisn = nis, nis = NULL
WHERE classroom_id IN (
  SELECT id FROM classrooms WHERE name LIKE 'X %'
) AND nis IS NOT NULL;
