import { NextResponse } from "next/server"

import { sendAllClassesMissingAttendanceRecap } from "@/lib/server/whatsapp"

export async function POST() {
  try {
    const result = await sendAllClassesMissingAttendanceRecap()

    return NextResponse.json(result)
  } catch (error) {
    console.error("Error sending WhatsApp test message:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to send WhatsApp test message",
      },
      { status: 500 }
    )
  }
}
