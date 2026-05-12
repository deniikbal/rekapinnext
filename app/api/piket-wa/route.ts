import { NextRequest, NextResponse } from "next/server"
import { Pool } from "pg"

import { sendWhatsAppMessage } from "@/lib/server/whatsapp"

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { target, message } = body

    if (!message) {
      return NextResponse.json({ error: "Pesan wajib diisi" }, { status: 400 })
    }

    await sendWhatsAppMessage(message, target || undefined)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error sending piket WA:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal mengirim" },
      { status: 500 }
    )
  }
}
