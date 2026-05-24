import pg from "pg"
import { config } from "dotenv"

config({ path: ".env.local" })

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })

async function run() {
  try {
    const colRes = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'violations';
    `)
    console.log("Violations Columns:")
    console.log(colRes.rows)

    const rowRes = await pool.query(`
      SELECT v.id, v.date, v.created_at, vt.name as violation_name, s.name as student_name
      FROM violations v
      JOIN students s ON s.id = v.student_id
      JOIN violation_types vt ON vt.id = v.violation_type_id
      ORDER BY v.created_at DESC
      LIMIT 10;
    `)
    console.log("\nRecent Violations:")
    console.log(rowRes.rows)
  } catch (err) {
    console.error(err)
  } finally {
    await pool.end()
  }
}

run()
