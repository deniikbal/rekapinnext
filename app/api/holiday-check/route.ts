import { NextRequest, NextResponse } from "next/server"
import { headers } from "next/headers"
import { getHolidayInfo } from "@/lib/server/holidays"
import { auth } from "@/lib/auth"

// GET /api/holiday-check?date=YYYY-MM-DD
// Return { isHoliday, isWeekend, name } untuk tanggal tertentu.
// Wajib login (student/guru/admin) — cegah abuse.
export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    })
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const sp = request.nextUrl.searchParams
    const date = String(sp.get("date") || "").trim().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "Parameter date wajib diisi (YYYY-MM-DD)" },
        { status: 400 }
      )
    }
    const info = await getHolidayInfo(date)
    return NextResponse.json(info)
  } catch (error) {
    console.error("Error checking holiday:", error)
    return NextResponse.json(
      { error: "Gagal memeriksa hari libur" },
      { status: 500 }
    )
  }
}
