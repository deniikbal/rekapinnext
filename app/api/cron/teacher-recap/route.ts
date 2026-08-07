import { NextRequest, NextResponse } from "next/server"

import { getWhatsAppSettings } from "@/lib/server/whatsapp"
import { getJakartaDate, sendTeacherRecap } from "@/lib/server/teacher-recap"

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  const cronSecret = process.env.CRON_SECRET || process.env.CRON_SECRET_KEY
  const url = new URL(request.url)
  const keyParam = url.searchParams.get("key")

  if (!cronSecret) {
    console.error("CRON_SECRET belum dikonfigurasi")
    return NextResponse.json(
      { error: "CRON_SECRET belum dikonfigurasi" },
      { status: 500 }
    )
  }

  const isValidHeader = authHeader === `Bearer ${cronSecret}`
  const isValidParam = keyParam === cronSecret

  if (!isValidHeader && !isValidParam) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const settings = await getWhatsAppSettings()
  if (!settings?.is_automation_active) {
    return NextResponse.json(
      {
        success: false,
        error: "Otomasi absensi sedang nonaktif",
      },
      { status: 200 }
    )
  }

  try {
    const result = await sendTeacherRecap({ date: getJakartaDate() })

    if (!result.success) {
      return NextResponse.json(
        { success: false, ...result.data },
        { status: result.status }
      )
    }

    return NextResponse.json({
      success: true,
      date: result.data.date,
      total_classrooms: result.data.total_classrooms,
      total_missing: result.data.total_missing,
    })
  } catch (error) {
    console.error("Error cron teacher recap:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim rekap kehadiran guru via cron",
      },
      { status: 500 }
    )
  }
}
