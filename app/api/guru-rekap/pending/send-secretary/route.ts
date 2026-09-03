import { NextRequest, NextResponse } from "next/server"
import { sendSecretaryWAForClassroom } from "@/lib/server/secretary-wa"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const date = String(body.date || "").trim()
    const classroomId = Number(body.classroom_id)

    if (!date || !classroomId || Number.isNaN(classroomId)) {
      return NextResponse.json(
        { error: "Parameter date dan classroom_id wajib diisi" },
        { status: 400 }
      )
    }

    const result = await sendSecretaryWAForClassroom(date, classroomId)

    if (result.skipped) {
      return NextResponse.json({ error: result.reason }, { status: 400 })
    }

    const sentNames = result.sent_to.map((s) => s.name).join(", ")
    const message =
      result.failed.length === 0
        ? `Pesan terkirim ke ${result.sent_to.length} sekretaris ${result.classroom_name}: ${sentNames}`
        : `Terkirim ke ${result.sent_to.length}/${result.sent_to.length + result.failed.length} sekretaris. Gagal: ${result.failed.map((f) => f.name).join(", ")}`

    return NextResponse.json({
      success: result.failed.length === 0,
      message,
      sent: result.sent_to.length,
      total_targets: result.sent_to.length + result.failed.length,
      sent_to: result.sent_to,
      failed: result.failed,
      classroom_name: result.classroom_name,
      pending_count: result.pending_count,
    })
  } catch (error) {
    console.error("Error sending pending guru rekap to secretary:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal mengirim pesan WA ke sekretaris",
      },
      { status: 500 }
    )
  }
}
