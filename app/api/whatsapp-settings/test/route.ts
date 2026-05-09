import { NextResponse } from "next/server"

import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

export async function POST() {
  try {
    const now = new Intl.DateTimeFormat("id-ID", {
      dateStyle: "full",
      timeStyle: "short",
    }).format(new Date())

    const result = await sendWhatsAppMessage(
      `Test notifikasi RekapinNext berhasil dikirim pada ${now}.`
    )

    return NextResponse.json({ success: true, result })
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
