import { NextRequest, NextResponse } from "next/server"

import {
  getPermissionById,
  markPermissionReturned,
} from "@/lib/server/permissions"

/**
 * Catat siswa kembali (untuk type='keluar').
 * POST body: { note? } atau kosong.
 * Public (no auth) untuk tahap 1 - biasanya dipanggil dari halaman
 * /permissions/return/[id] yang dibuka oleh siswa/piket.
 * NOTE: Idealnya dibatasi via token juga, tapi tahap 1 simplified.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id: idStr } = await context.params
  const id = Number(idStr)
  if (!id || Number.isNaN(id)) {
    return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
  }

  const permission = await getPermissionById(id)
  if (!permission) {
    return NextResponse.json({ error: "Izin tidak ditemukan" }, { status: 404 })
  }
  if (permission.status !== "diizinkan") {
    return NextResponse.json(
      { error: `Tidak bisa catat kembali: status saat ini '${permission.status}'` },
      { status: 409 },
    )
  }
  if (permission.type !== "keluar") {
    return NextResponse.json(
      { error: "Izin pulang tidak perlu dicatat kembali" },
      { status: 400 },
    )
  }

  let note: string | null = null
  try {
    const body = await request.json()
    if (body?.note) note = String(body.note).slice(0, 200)
  } catch {
    // body kosong OK
  }

  const updated = await markPermissionReturned(id, { note })
  if (!updated) {
    return NextResponse.json(
      { error: "Gagal catat kembali" },
      { status: 500 },
    )
  }
  return NextResponse.json({
    success: true,
    status: updated.status,
    returned_at: updated.returned_at,
  })
}
