import { NextRequest, NextResponse } from "next/server"

import { sendTeacherRecap } from "@/lib/server/teacher-recap"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const date = body.date ? String(body.date) : undefined
    const testMode = Boolean(body.test_mode)

    const result = await sendTeacherRecap({ date, testMode })

    return NextResponse.json(result.data, { status: result.status })
  } catch (error) {
    console.error("Error sending teacher recap:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim rekap kehadiran guru",
      },
      { status: 500 }
    )
  }
}
