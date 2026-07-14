import { NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS student_classroom_history (
        id BIGSERIAL PRIMARY KEY,
        student_id BIGINT NOT NULL REFERENCES students(id),
        classroom_id BIGINT NULL REFERENCES classrooms(id),
        academic_year_id BIGINT NOT NULL REFERENCES academic_years(id),
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        started_at DATE NOT NULL,
        ended_at DATE NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)

    const result = await pool.query(`
      SELECT
        s.id, s.name, s.nis, s.email, s.gender, s.status,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'academicYear', ay.name,
                'className', c.name,
                'status', sch.status,
                'startedAt', sch.started_at,
                'endedAt', sch.ended_at
              ) ORDER BY ay.start_date DESC
            )
            FROM student_classroom_history sch
            LEFT JOIN academic_years ay ON ay.id = sch.academic_year_id AND ay.deleted_at IS NULL
            LEFT JOIN classrooms c ON c.id = sch.classroom_id AND c.deleted_at IS NULL
            WHERE sch.student_id = s.id
          ),
          '[]'::json
        ) AS class_history
      FROM students s
      WHERE s.deleted_at IS NULL AND s.status = 'lulus'
      ORDER BY s.name ASC
    `)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Error fetching alumni:", error)
    return NextResponse.json(
      { error: "Failed to fetch alumni" },
      { status: 500 }
    )
  }
}
