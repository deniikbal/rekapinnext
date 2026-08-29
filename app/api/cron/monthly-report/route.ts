import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import {
  generateAndSendAllClassesReport,
  getMonthRangeJakarta,
} from "@/lib/server/monthly-report"

/**
 * Cron job untuk kirim laporan bulanan per kelas ke wali kelas via WhatsApp.
 * Jadwal: tanggal 1 jam 00:01 WIB. Cron entry di crontab:
 *   1 0 1 * * curl -s "http://127.0.0.1:3000/api/cron/monthly-report?key=***"
 * Keamanan: Memerlukan `Authorization: Bearer *** atau query parameter `?key=***`.
 *
 * Query params:
 *   - month: 1-12 (opsional, default bulan lalu)
 *   - year: 4-digit (opsional, default tahun ini)
 *   - month dan year digunakan untuk rekapitulasi; default = bulan sebelumnya relatif
 *     terhadap waktu server UTC. Cron 00:01 WIB aman untuk ambil bulan sebelumnya.
 */
export async function GET(request: NextRequest) {
  // HARD-DISABLED setelah insiden double-send. Aktifkan lagi hanya setelah
  // Pak Deni konfirmasi manual. Aktifkan dengan hapus blok ini.
  return NextResponse.json(
    {
      error: "Endpoint disabled",
      reason: "Monthly report API di-disable sementara sampai konfirmasi manual dari admin",
      re_enable: "Hapus blok 'HARD-DISABLED' di app/api/cron/monthly-report/route.ts",
    },
    { status: 503 },
  )
}

// Function disabled_legacy tetap didefinisikan untuk referensi (bukan Next.js route export).
// Tidak boleh di-export sebagai Route handler; jika diaktifkan, hapus blok HARD-DISABLED
// di bawah dan rename `disabled_legacy` jadi `GET`.
async function disabled_legacy(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  const cronSecret = process.env.CRON_SECRET || process.env.CRON_SECRET_KEY
  const url = new URL(request.url)
  const keyParam = url.searchParams.get("key")

  if (!cronSecret) {
    console.error("CRON_SECRET belum dikonfigurasi")
    return NextResponse.json(
      { error: "CRON_SECRET belum dikonfigurasi" },
      { status: 500 },
    )
  }

  const isValidHeader = authHeader === `Bearer ${cronSecret}`
  const isValidParam = keyParam === cronSecret

  if (!isValidHeader && !isValidParam) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  // Default: bulan sebelumnya relatif terhadap "hari ini" dalam zona Asia/Jakarta.
  // Pakai helper WIB-aware supaya logikanya tetap benar di semua zone server.
  const todayJakarta = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
  // todayJakarta: "YYYY-MM-DD"
  const tjYear = Number(todayJakarta.slice(0, 4))
  const tjMonth = Number(todayJakarta.slice(5, 7))
  // Bulan sebelumnya
  const defaultYear = tjMonth === 1 ? tjYear - 1 : tjYear
  const defaultMonth = tjMonth === 1 ? 12 : tjMonth - 1
  const year = Number(url.searchParams.get("year")) || defaultYear
  const month = Number(url.searchParams.get("month")) || defaultMonth

  // SAFETY: default dry-run. Kirim WA real hanya kalau `?send=1` (atau header X-Allow-Send: 1).
  // Header ini opsional; cron yang legitimate akan set via env.
  const sendFlag = url.searchParams.get("send") === "1"
  const headerAllow = request.headers.get("x-allow-send") === "1"

  if (!sendFlag && !headerAllow) {
    // Dry-run: hitung statistik saja, tidak kirim WA. Return shape yang sama supaya caller tidak crash.
    const allClasses = await pool.query<{ id: number; name: string }>(
      `SELECT id, name FROM classrooms WHERE deleted_at IS NULL ORDER BY name ASC`,
    )
    const range2 = getMonthRangeJakarta(year, month)
    const summary = {
      period: range2.label,
      range: { start: range2.start, end: range2.end },
      total: allClasses.rows.length,
      would_send: 0,
      would_skip: 0,
      skipped: [] as { classroom: string; reason: string }[],
      note: "DRY-RUN: tambah ?send=1 untuk benar-benar kirim WhatsApp",
    }
    console.info(
      `[cron/monthly-report] DRY-RUN periode=${summary.period} total=${summary.total}`,
    )
    return NextResponse.json(summary)
  }

  if (month < 1 || month > 12 || year < 2020 || year > 2100) {
    return NextResponse.json(
      { error: "Parameter month/year tidak valid" },
      { status: 400 },
    )
  }

  const range = getMonthRangeJakarta(year, month)
  const ctx = {
    year,
    month,
    periodLabel: range.label,
    startDate: range.start,
    endDate: range.end,
  }

  console.info(
    `[cron/monthly-report] mulai periode=${ctx.periodLabel} (${ctx.startDate}..${ctx.endDate})`,
  )

  try {
    const result = await generateAndSendAllClassesReport(ctx)
    console.info(
      `[cron/monthly-report] selesai total=${result.total} sent=${result.sent} skipped=${result.skipped.length} errors=${result.errors.length}`,
    )
    if (result.errors.length > 0) {
      console.error(
        `[cron/monthly-report] errors:`,
        result.errors.map((e) => `${e.classroom}: ${e.reason}`).join("; "),
      )
    }
    return NextResponse.json({
      period: ctx.periodLabel,
      range: { start: ctx.startDate, end: ctx.endDate },
      total: result.total,
      sent: result.sent,
      skipped: result.skipped,
      errors: result.errors,
    })
  } catch (e) {
    const reason = e instanceof Error ? e.message : "Unknown error"
    console.error(`[cron/monthly-report] gagal: ${reason}`)
    return NextResponse.json(
      { error: "Gagal kirim laporan bulanan", reason },
      { status: 500 },
    )
  }
}
