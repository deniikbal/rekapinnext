import { config } from "dotenv"
import { readFileSync } from "fs"
import { join, dirname } from "path"
import { fileURLToPath } from "url"
import pg from "pg"

config({ path: ".env" })
config({ path: ".env.local", override: true })

const { Pool } = pg

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set")
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

const __dirname = dirname(fileURLToPath(import.meta.url))
const sqlPath = join(__dirname, "..", "migrations", "002_create_teacher_tables.sql")
const sql = readFileSync(sqlPath, "utf-8")

try {
  await pool.query(sql)
  console.log("Teacher tables migration complete: teacher_schedules and teacher_attendances are ready.")
} finally {
  await pool.end()
}
