CREATE TABLE IF NOT EXISTS teacher_schedules (
  id BIGSERIAL PRIMARY KEY,
  classroom_id BIGINT NOT NULL REFERENCES classrooms(id),
  teacher_id UUID NOT NULL REFERENCES teachers(id),
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  subject VARCHAR(100) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ NULL,
  CONSTRAINT teacher_schedules_unique UNIQUE (classroom_id, teacher_id, day_of_week)
);

CREATE INDEX IF NOT EXISTS idx_teacher_schedules_classroom_day
  ON teacher_schedules (classroom_id, day_of_week)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS teacher_attendances (
  id BIGSERIAL PRIMARY KEY,
  classroom_id BIGINT NOT NULL REFERENCES classrooms(id),
  teacher_id UUID NOT NULL REFERENCES teachers(id),
  date DATE NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('hadir', 'tugas', 'tidak_hadir')),
  filled_by BIGINT NOT NULL REFERENCES students(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ NULL,
  CONSTRAINT teacher_attendances_unique UNIQUE (classroom_id, teacher_id, date)
);

CREATE INDEX IF NOT EXISTS idx_teacher_attendances_date
  ON teacher_attendances (classroom_id, date)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_teacher_attendances_filled_by
  ON teacher_attendances (filled_by)
  WHERE deleted_at IS NULL;

ALTER TABLE teacher_schedules
  ADD COLUMN IF NOT EXISTS subject VARCHAR(100) NOT NULL DEFAULT '';
