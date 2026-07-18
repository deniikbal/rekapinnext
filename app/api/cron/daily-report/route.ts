import { NextRequest, NextResponse } from "next/server"

import { sendDailyReport } from "@/lib/server/daily-report"
import { getWhatsAppSettings } from "@/lib/server/whatsapp"

/**
 * Cron job untuk kirim laporan absensi harian otomatis.
 * Dijadwalkan via vercel.json (default 13:00 WIB / 06:00 UTC).
 *
 * Keamanan: Vercel cron otomatis mengirim header
 * `Authorization: Bearer ${CRON_SECRET}`. Tanpa secret yang cocok, ditolak.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  const cronSecret = process.env.CRON_SECRET

  if (!cronSecret) {
    console.error("CRON_SECRET belum dikonfigurasi")
    return NextResponse.json(
      { error: "CRON_SECRET belum dikonfigurasi" },
      { status: 500 }
    )
  }

  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  // Hanya kirim jika otomasi aktif di pengaturan WhatsApp
  const settings = await getWhatsAppSettings()
  if (!settings?.is_automation_active) {
    return NextResponse.json(
      {
        success: false,
        error: "Otomasi laporan harian sedang nonaktif",
      },
      { status: 200 }
    )
  }

  try {
    const result = await sendDailyReport({})

    console.info(
      `[cron/daily-report] date=${result.data.date} sent=${result.data.sent.length} skipped=${result.data.skipped.length}`
    )

    return NextResponse.json(result.data, { status: result.status })
  } catch (error) {
    console.error("Error cron daily report:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim laporan harian via cron",
      },
      { status: 500 }
    )
  }
}
