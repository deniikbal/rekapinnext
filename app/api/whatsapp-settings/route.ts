import { NextRequest, NextResponse } from "next/server"

import {
  getWhatsAppSettings,
  saveWhatsAppSettings,
} from "@/lib/server/whatsapp"

export async function GET() {
  try {
    const settings = await getWhatsAppSettings()
    return NextResponse.json(settings)
  } catch (error) {
    console.error("Error fetching WhatsApp settings:", error)
    return NextResponse.json(
      { error: "Failed to fetch WhatsApp settings" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()

    const settings = await saveWhatsAppSettings({
      id: body.id ? Number(body.id) : null,
      endpoint_url: body.endpoint_url,
      device_id: body.device_id,
      username: body.username,
      password: body.password,
      is_automation_active: body.is_automation_active,
      target: body.target,
      send_time: body.send_time,
      secretary_group: body.secretary_group,
    })

    return NextResponse.json(settings)
  } catch (error) {
    console.error("Error saving WhatsApp settings:", error)
    return NextResponse.json(
      { error: "Failed to save WhatsApp settings" },
      { status: 500 }
    )
  }
}
