import { NextResponse } from "next/server"

import { getNationalHolidays } from "@/lib/server/holidays"

export async function GET() {
  const holidays = await getNationalHolidays()
  return NextResponse.json(holidays)
}
