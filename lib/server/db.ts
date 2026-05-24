import { Pool } from "pg"

const globalForPg = globalThis as typeof globalThis & {
  rekapinPgPool?: Pool
}

export const pool =
  globalForPg.rekapinPgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
  })

if (process.env.NODE_ENV !== "production") {
  globalForPg.rekapinPgPool = pool
}
