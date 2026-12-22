import { NextRequest, NextResponse } from "next/server"

import { getAttendanceDayStatus } from "@/lib/server/attendance-status"

export const dynamic = "force-dynamic"

/**
 * GET /api/attendance-control/status?date=YYYY-MM-DD
 * Status form absen untuk satu tanggal (publik, read-only):
 * dipakai halaman /absensi untuk menampilkan banner "absensi dinonaktifkan".
 */
export async function GET(request: NextRequest) {
  try {
    const date = String(
      request.nextUrl.searchParams.get("date") ?? ""
    ).trim()

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "Parameter date wajib diisi (YYYY-MM-DD)" },
        { status: 400 }
      )
    }

    const status = await getAttendanceDayStatus(date)
    return NextResponse.json(status)
  } catch (error) {
    console.error("GET /api/attendance-control/status", error)
    return NextResponse.json(
      { error: "Gagal memeriksa status absensi" },
      { status: 500 }
    )
  }
}
