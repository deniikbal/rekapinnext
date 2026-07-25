import { Pool } from "pg"

const globalForPg = globalThis as typeof globalThis & {
  rekapinPgPool?: Pool
}

export const pool =
  globalForPg.rekapinPgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 30000,
    keepAlive: true,
  })

pool.on("error", (err) => {
  console.error("Unexpected database pool error:", err)
})

if (process.env.NODE_ENV !== "production") {
  globalForPg.rekapinPgPool = pool
}
