import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import {
  approvePermissionStep,
  finalizeAfterPiket,
  getPermissionById,
  getPermissionByToken,
  rejectPermission,
  type PermissionStatus,
} from "@/lib/server/permissions"

/**
 * Approve atau reject izin. Public endpoint (token-based, no login).
 * POST body: { action: "approve" | "reject", actor_id?, actor_name?, note? }
 * Token dicek via query `?token=...&role=mapel|wali|piket`.
 * Token 1x pakai — setelah dipakai, di-NULL-kan di DB.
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
  const url = new URL(request.url)
  const token = url.searchParams.get("token") ?? ""
  const role = url.searchParams.get("role") ?? ""
  if (!token || (role !== "mapel" && role !== "wali" && role !== "piket")) {
    return NextResponse.json(
      { error: "Token/role tidak valid" },
      { status: 400 },
    )
  }

  // Validasi token
  const permission = await getPermissionByToken(id, token, role)
  if (!permission) {
    return NextResponse.json(
      { error: "Token tidak valid atau sudah dipakai" },
      { status: 403 },
    )
  }
  if (
    permission.status === "ditolak" ||
    permission.status === "selesai" ||
    permission.status === "pulang"
  ) {
    return NextResponse.json(
      { error: "Izin sudah selesai/ditolak" },
      { status: 409 },
    )
  }

  let body: {
    action?: string
    actor_id?: string
    actor_name?: string
    note?: string
  } = {}
  try {
    body = await request.json()
  } catch {
    // body kosong OK untuk approve simple
  }

  const action = body.action === "reject" ? "reject" : "approve"
  const actorId = body.actor_id ?? null
  const actorName = body.actor_name ?? null

  if (action === "reject") {
    const reason = String(body.note ?? "").trim()
    if (!reason) {
      return NextResponse.json(
        { error: "Alasan penolakan wajib diisi" },
        { status: 400 },
      )
    }
    const updated = await rejectPermission(id, role as "mapel" | "wali" | "piket", {
      actorId,
      actorName,
      reason,
    })
    return NextResponse.json({
      success: true,
      status: updated.status,
      rejected_by: role,
    })
  }

  // approve
  const updated = await approvePermissionStep(id, role as "mapel" | "wali" | "piket", {
    actorId,
    actorName,
    note: body.note ?? null,
  })

  // Jika piket approve -> finalize
  let final: typeof updated = updated
  if (role === "piket") {
    final = await finalizeAfterPiket(id)
  }

  // Ambil info kelas + wali untuk respon
  const ctxRes = await pool.query<{
    student_name: string
    student_nis: string
    classroom_name: string
    wali_name: string | null
  }>(
    `
    SELECT s.name AS student_name, s.nis AS student_nis,
           c.name AS classroom_name, t.nama AS wali_name
    FROM permission_requests p
    JOIN students s ON s.id = p.student_id
    JOIN classrooms c ON c.id = p.classroom_id
    LEFT JOIN teachers t ON t.id = c.teacher_id
    WHERE p.id = $1
    `,
    [id],
  )
  const ctx = ctxRes.rows[0]

  // Trigger WA ke approver berikutnya DISABLED di tahap development.
  // Caller/admin trigger manual via dashboard.
  // Untuk production, uncomment:
  //
  // if (role === "wali" && final.status === "menunggu_piket") {
  //   const msg = buildPiketRequestMessage({ permission: final, ... })
  //   await sendWhatsAppMessage(msg, piketGroupWa)
  // }
  // if (role === "piket") {
  //   const msg = buildApprovedLogToSatpam({ permission: final, ... })
  //   await sendWhatsAppMessage(msg, satpamGroupWa)
  // }

  return NextResponse.json({
    success: true,
    status: final.status,
    next_step: nextStepLabel(final.status),
    student: ctx?.student_name,
    classroom: ctx?.classroom_name,
  })
}

function nextStepLabel(status: PermissionStatus): string {
  switch (status) {
    case "menunggu_walikelas":
      return "Menunggu approval wali kelas"
    case "menunggu_piket":
      return "Menunggu approval guru piket"
    case "diizinkan":
      return "Izin disetujui, siswa boleh keluar"
    case "pulang":
      return "Izin pulang disetujui"
    case "selesai":
      return "Siswa sudah kembali"
    case "ditolak":
      return "Izin ditolak"
    default:
      return status
  }
}
