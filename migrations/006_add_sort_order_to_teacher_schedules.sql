ALTER TABLE teacher_schedules
  ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;

WITH numbered AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY classroom_id, day_of_week
      ORDER BY id ASC
    ) - 1 AS seq
  FROM teacher_schedules
  WHERE deleted_at IS NULL
)
UPDATE teacher_schedules ts
SET sort_order = numbered.seq
FROM numbered
WHERE ts.id = numbered.id;

CREATE INDEX IF NOT EXISTS idx_teacher_schedules_sort
  ON teacher_schedules (classroom_id, day_of_week, sort_order)
  WHERE deleted_at IS NULL;
