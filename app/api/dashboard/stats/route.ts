import { NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

export async function GET() {
  try {
    const result = await pool.query<{
      total_students: string
      new_students_this_month: string
      today_present: string
      today_total: string
      completed_classrooms: string
      total_classrooms: string
      month_attendance_records: string
      today_attendance_records: string
    }>(`
      WITH active_students AS (
        SELECT id, classroom_id, created_at
        FROM students
        WHERE deleted_at IS NULL AND status = 'aktif'
      ), latest_today AS (
        SELECT
          s.id AS student_id,
          s.classroom_id,
          latest_attendance.status
        FROM active_students s
        LEFT JOIN LATERAL (
          SELECT attendance_row.status
          FROM attendance attendance_row
          WHERE attendance_row.student_id = s.id
            AND (attendance_row.date + interval '7 hours')::date = (now() AT TIME ZONE 'Asia/Jakarta')::date
            AND attendance_row.deleted_at IS NULL
          ORDER BY
            attendance_row.updated_at DESC NULLS LAST,
            attendance_row.created_at DESC NULLS LAST
          LIMIT 1
        ) latest_attendance ON true
      ), classroom_summary AS (
        SELECT
          classroom_id,
          COUNT(*)::int AS total_students,
          COUNT(*) FILTER (WHERE status IS NOT NULL)::int AS recorded_students
        FROM latest_today
        WHERE classroom_id IS NOT NULL
        GROUP BY classroom_id
      ), month_latest_records AS (
        SELECT DISTINCT ON (a.student_id, (a.date + interval '7 hours')::date)
          a.student_id,
          (a.date + interval '7 hours')::date AS attendance_date,
          a.status
        FROM attendance a
        JOIN active_students s ON s.id = a.student_id
        WHERE a.deleted_at IS NULL
          AND date_trunc('month', (a.date + interval '7 hours')::date) = date_trunc('month', (now() AT TIME ZONE 'Asia/Jakarta')::date)
        ORDER BY
          a.student_id,
          (a.date + interval '7 hours')::date,
          a.updated_at DESC NULLS LAST,
          a.created_at DESC NULLS LAST
      )
      SELECT
        (SELECT COUNT(*) FROM active_students)::text AS total_students,
        (
          SELECT COUNT(*)
          FROM active_students
          WHERE date_trunc('month', created_at) = date_trunc('month', (now() AT TIME ZONE 'Asia/Jakarta')::date)
        )::text AS new_students_this_month,
        (SELECT COUNT(*) FROM latest_today WHERE lower(status) = 'hadir')::text AS today_present,
        (SELECT COUNT(*) FROM active_students)::text AS today_total,
        (
          SELECT COUNT(*)
          FROM classroom_summary
          WHERE total_students > 0 AND recorded_students = total_students
        )::text AS completed_classrooms,
        (SELECT COUNT(*) FROM classroom_summary WHERE total_students > 0)::text AS total_classrooms,
        (SELECT COUNT(*) FROM month_latest_records WHERE status IS NOT NULL)::text AS month_attendance_records,
        (SELECT COUNT(*) FROM latest_today WHERE status IS NOT NULL)::text AS today_attendance_records
    `)

    const row = result.rows[0]
    const totalStudents = Number(row.total_students)
    const todayPresent = Number(row.today_present)
    const todayTotal = Number(row.today_total)
    const completedClassrooms = Number(row.completed_classrooms)
    const totalClassrooms = Number(row.total_classrooms)
    const todayAttendanceRecords = Number(row.today_attendance_records)

    return NextResponse.json({
      totalStudents,
      newStudentsThisMonth: Number(row.new_students_this_month),
      todayPresent,
      todayTotal,
      todayAttendancePercent: todayTotal
        ? Math.round((todayPresent / todayTotal) * 1000) / 10
        : 0,
      completedClassrooms,
      totalClassrooms,
      completedClassroomsPercent: totalClassrooms
        ? Math.round((completedClassrooms / totalClassrooms) * 100)
        : 0,
      monthAttendanceRecords: Number(row.month_attendance_records),
      todayAttendanceRecords,
    })
  } catch (error) {
    console.error("Error fetching dashboard stats:", error)
    return NextResponse.json(
      { error: "Failed to fetch dashboard stats" },
      { status: 500 }
    )
  }
}
