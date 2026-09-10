import { pool } from "@/lib/server/db"

export async function ensureHealthTables() {
  // Health periods — e.g. "September 2026", created by admin
  await pool.query(`
    CREATE TABLE IF NOT EXISTS health_periods (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ NULL
    )
  `)

  // Individual measurements per student per period
  await pool.query(`
    CREATE TABLE IF NOT EXISTS health_measurements (
      id BIGSERIAL PRIMARY KEY,
      period_id BIGINT NOT NULL REFERENCES health_periods(id),
      student_id BIGINT NOT NULL REFERENCES students(id),
      weight_kg NUMERIC(5,1) NOT NULL,
      waist_cm NUMERIC(5,1) NOT NULL,
      measured_by_student_id BIGINT NULL REFERENCES students(id),
      measured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (period_id, student_id)
    )
  `)
}

export type HealthReportRow = {
  student_id: number
  student_name: string
  nis: string
  classroom_id: number | null
  classroom_name: string | null
  measurement_id: number | null
  weight_kg: number | null
  waist_cm: number | null
  prev_weight: number | null
  prev_waist: number | null
  weight_gain: number | null
  waist_gain: number | null
  is_risk: boolean
  measured: boolean
}

/**
 * Laporan BB/LP per periode + delta vs periode sebelumnya.
 * Risk = naik BB >= 3 kg ATAU naik LP >= 5 cm.
 * classroomId null = semua kelas.
 */
export async function buildHealthReport(periodId: number, classroomId: number | null) {
  const period = await pool.query(
    `SELECT start_date FROM health_periods WHERE id = $1 AND deleted_at IS NULL`,
    [periodId]
  )
  if (!period.rows.length) return null

  const prev = await pool.query(
    `SELECT id FROM health_periods
     WHERE end_date < $1::date AND deleted_at IS NULL
     ORDER BY end_date DESC LIMIT 1`,
    [period.rows[0].start_date]
  )
  const prevPeriodId = prev.rows[0]?.id ?? null

  let query = `
    SELECT
      s.id AS student_id,
      s.name AS student_name,
      s.nis,
      s.classroom_id,
      c.name AS classroom_name,
      cur.id AS measurement_id,
      cur.weight_kg::text AS weight_kg,
      cur.waist_cm::text AS waist_cm,
      prev.weight_kg::text AS prev_weight,
      prev.waist_cm::text AS prev_waist,
      cur.measured_at
    FROM students s
    JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
    LEFT JOIN health_measurements cur ON cur.period_id = $1 AND cur.student_id = s.id
    LEFT JOIN health_measurements prev ON prev.period_id = $2 AND prev.student_id = s.id
    WHERE s.gender = 'P'
      AND s.deleted_at IS NULL
      AND (s.status = 'aktif' OR s.status IS NULL)
  `
  const params: unknown[] = [periodId, prevPeriodId]
  if (classroomId) {
    query += ` AND s.classroom_id = $3`
    params.push(classroomId)
  }
  query += ` ORDER BY c.name, s.name`

  const r = await pool.query(query, params)
  const rows: HealthReportRow[] = r.rows.map((row: Record<string, string | null>) => {
    const weight = row.weight_kg ? Number(row.weight_kg) : null
    const waist = row.waist_cm ? Number(row.waist_cm) : null
    const prevWeight = row.prev_weight ? Number(row.prev_weight) : null
    const prevWaist = row.prev_waist ? Number(row.prev_waist) : null
    const weightGain = weight !== null && prevWeight !== null ? weight - prevWeight : null
    const waistGain = waist !== null && prevWaist !== null ? waist - prevWaist : null
    const isRisk = (weightGain !== null && weightGain >= 3) || (waistGain !== null && waistGain >= 5)
    return {
      student_id: Number(row.student_id),
      student_name: row.student_name ?? "-",
      nis: row.nis ?? "-",
      classroom_id: row.classroom_id ? Number(row.classroom_id) : null,
      classroom_name: row.classroom_name,
      measurement_id: row.measurement_id ? Number(row.measurement_id) : null,
      weight_kg: weight,
      waist_cm: waist,
      prev_weight: prevWeight,
      prev_waist: prevWaist,
      weight_gain: weightGain,
      waist_gain: waistGain,
      is_risk: isRisk,
      measured: weight !== null,
    }
  })

  return {
    period_id: periodId,
    prev_period_id: prevPeriodId,
    total: rows.length,
    measured: rows.filter((x) => x.measured).length,
    risk_count: rows.filter((x) => x.is_risk).length,
    rows,
  }
}