import { config } from "dotenv"
import pg from "pg"

config({ path: ".env" })
config({ path: ".env.local", override: true })

const { Pool } = pg

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set")
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

try {
  const yearResult = await pool.query(`
    SELECT id, name, start_date
    FROM academic_years
    WHERE deleted_at IS NULL AND is_active = true
    LIMIT 1
  `)

  const activeYear = yearResult.rows[0]

  if (!activeYear) {
    throw new Error(
      "Belum ada tahun ajaran aktif. Buat dan aktifkan tahun ajaran terlebih dahulu."
    )
  }

  const result = await pool.query(
    `
      INSERT INTO student_classroom_history (
        student_id, classroom_id, academic_year_id, status, started_at
      )
      SELECT s.id, s.classroom_id, $1, 'active', $2::date
      FROM students s
      WHERE s.deleted_at IS NULL
        AND s.status = 'aktif'
        AND s.classroom_id IS NOT NULL
      ON CONFLICT (student_id, academic_year_id)
      DO UPDATE SET
        classroom_id = EXCLUDED.classroom_id,
        status = 'active',
        started_at = EXCLUDED.started_at,
        ended_at = NULL,
        updated_at = now()
      RETURNING id
    `,
    [activeYear.id, activeYear.start_date]
  )

  console.log(
    `Histori awal berhasil diisi untuk ${result.rowCount} siswa pada tahun ajaran ${activeYear.name}.`
  )
} finally {
  await pool.end()
}
