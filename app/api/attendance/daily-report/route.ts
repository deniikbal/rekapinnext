import { NextRequest, NextResponse } from "next/server"

import { sendDailyReport } from "@/lib/server/daily-report"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const date = body.date ? String(body.date) : undefined
    const classroomId = body.classroom_id ? Number(body.classroom_id) : null
    const testMode = Boolean(body.test_mode)

    const result = await sendDailyReport({ date, classroomId, testMode })

    return NextResponse.json(
      result.success ? result.data : { ...result.data },
      { status: result.status }
    )
  } catch (error) {
    console.error("Error sending daily report:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim laporan harian",
      },
      { status: 500 }
    )
  }
}
