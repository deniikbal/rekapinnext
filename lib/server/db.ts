import { Pool } from "pg"

const globalForPg = globalThis as typeof globalThis & {
  rekapinPgPool?: Pool
}

export const pool =
  globalForPg.rekapinPgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    // Koneksi VPS->Neon lintas benua lambat (handshake ~2-4 detik).
    // Perpanjang idle & keepAlive agar koneksi hangat tidak sering mati.
    idleTimeoutMillis: 600000, // 10 menit
    connectionTimeoutMillis: 60000,
    keepAlive: true,
    // Kirim ping aplikasi tiap 120s biar NAT/firewall tidak memutus koneksi.
    keepAliveInitialDelayMillis: 120000,
  })

pool.on("error", (err) => {
  console.error("Unexpected database pool error:", err)
})

if (process.env.NODE_ENV !== "production") {
  globalForPg.rekapinPgPool = pool
}
