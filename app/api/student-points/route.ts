import { NextResponse } from "next/server"

export async function GET() {
  return NextResponse.json(
    { error: "Endpoint tidak digunakan" },
    { status: 410 }
  )
}
