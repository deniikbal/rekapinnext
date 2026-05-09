import { NextResponse } from "next/server"

import { getWhatsAppGroups } from "@/lib/server/whatsapp"

export async function GET() {
  try {
    const groups = await getWhatsAppGroups()
    return NextResponse.json(groups)
  } catch (error) {
    console.error("Error fetching WhatsApp groups:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch WhatsApp groups",
      },
      { status: 500 }
    )
  }
}
