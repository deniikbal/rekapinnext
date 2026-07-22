ALTER TABLE teacher_attendances
  ADD COLUMN IF NOT EXISTS subject VARCHAR(100);

UPDATE teacher_attendances ta
SET subject = ts.subject
FROM teacher_schedules ts
WHERE ta.subject IS NULL
  AND ts.classroom_id = ta.classroom_id
  AND ts.teacher_id = ta.teacher_id
  AND ts.day_of_week = EXTRACT(ISODOW FROM ta.date)::int
  AND ts.deleted_at IS NULL;
