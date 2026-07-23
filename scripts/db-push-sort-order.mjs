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
const sqlPath = join(
  __dirname,
  "..",
  "migrations",
  "006_add_sort_order_to_teacher_schedules.sql"
)
const sql = readFileSync(sqlPath, "utf-8")

try {
  await pool.query(sql)
  console.log(
    "Migration 006 complete: sort_order added to teacher_schedules."
  )
} finally {
  await pool.end()
}
