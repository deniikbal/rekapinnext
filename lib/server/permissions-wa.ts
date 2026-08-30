import type { PermissionRequest, PermissionType } from "@/lib/server/permissions"

export interface PermissionContext {
  permission: PermissionRequest
  student: { id: number; nis: string; name: string }
  classroom: { id: number; name: string }
  teacherName: string | null
  waliName: string | null
  appBaseUrl: string
}

const TZ = "Asia/Jakarta"
const fmtDateTime = (d: Date | string) =>
  new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TZ,
  }).format(new Date(d))
const fmtTime = (d: Date | string) =>
  new Intl.DateTimeFormat("id-ID", { timeStyle: "short", timeZone: TZ }).format(
    new Date(d),
  )
const typeLabel = (t: PermissionType) =>
  t === "keluar" ? "KELUAR (akan kembali)" : "PULANG (tidak kembali)"

export function buildMapelRequestMessage(ctx: PermissionContext): string {
  const p = ctx.permission
  const url = `${ctx.appBaseUrl}/permissions/approve/${p.id}?token=${p.mapel_token}&role=mapel`
  return [
    `[Rekapin] Pengajuan Izin Siswa`,
    ``,
    `${ctx.student.name} (${ctx.student.nis})`,
    `Kelas: ${ctx.classroom.name}`,
    `Jenis: ${typeLabel(p.type)}`,
    `Alasan: ${p.reason}`,
    p.planned_return_at ? `Rencana kembali: ${fmtTime(p.planned_return_at)} WIB` : null,
    ``,
    `Setujui / Tolak:`,
    url,
  ]
    .filter(Boolean)
    .join("\n")
}

export function buildWaliRequestMessage(ctx: PermissionContext): string {
  const p = ctx.permission
  const url = `${ctx.appBaseUrl}/permissions/approve/${p.id}?token=${p.wali_token}&role=wali`
  const mapelApprover = p.mapel_actor_name || "guru mapel"
  return [
    `[Rekapin] Izin Siswa (setelah approval guru mapel)`,
    ``,
    `${ctx.student.name} (${ctx.student.nis})`,
    `Kelas: ${ctx.classroom.name}`,
    `Jenis: ${typeLabel(p.type)}`,
    `Alasan: ${p.reason}`,
    p.planned_return_at ? `Rencana kembali: ${fmtTime(p.planned_return_at)} WIB` : null,
    ``,
    `Disetujui: ${mapelApprover}`,
    ``,
    `Setujui / Tolak:`,
    url,
  ]
    .filter(Boolean)
    .join("\n")
}

export function buildPiketRequestMessage(ctx: PermissionContext): string {
  const p = ctx.permission
  const url = `${ctx.appBaseUrl}/permissions/approve/${p.id}?token=${p.piket_token}&role=piket`
  const mapelApprover = p.mapel_actor_name || "-"
  const waliApprover = p.wali_actor_name || "-"
  return [
    `[Rekapin] Izin Siswa (setelah approval wali kelas)`,
    ``,
    `${ctx.student.name} (${ctx.student.nis})`,
    `Kelas: ${ctx.classroom.name}`,
    `Jenis: ${typeLabel(p.type)}`,
    `Alasan: ${p.reason}`,
    p.planned_return_at ? `Rencana kembali: ${fmtTime(p.planned_return_at)} WIB` : null,
    ``,
    `Disetujui mapel: ${mapelApprover}`,
    `Disetujui wali: ${waliApprover}`,
    ``,
    `Setujui / Tolak:`,
    url,
  ]
    .filter(Boolean)
    .join("\n")
}

export function buildApprovedLogToSatpam(ctx: PermissionContext): string {
  const p = ctx.permission
  return [
    `[Rekapin] Izin Disetujui`,
    ``,
    `${ctx.student.name} (${ctx.student.nis})`,
    `Kelas: ${ctx.classroom.name}`,
    `Jenis: ${typeLabel(p.type)}`,
    `Alasan: ${p.reason}`,
    p.planned_return_at ? `Rencana kembali: ${fmtTime(p.planned_return_at)} WIB` : null,
    ``,
    `Status: ${p.type === "pulang" ? "PULANG (tidak kembali)" : "KELUAR (siswa diizinkan lewat gerbang)"}`,
  ]
    .filter(Boolean)
    .join("\n")
}

export function buildRejectedMessage(
  ctx: PermissionContext,
  rejectedBy: "mapel" | "wali" | "piket",
): string {
  const p = ctx.permission
  const actorName =
    rejectedBy === "mapel"
      ? p.mapel_actor_name
      : rejectedBy === "wali"
        ? p.wali_actor_name
        : p.piket_actor_name
  return [
    `[Rekapin] Izin Ditolak`,
    ``,
    `${ctx.student.name} (${ctx.student.nis}) - ${ctx.classroom.name}`,
    `Ditolak oleh: ${rejectedBy} (${actorName ?? "-"})`,
    `Alasan penolakan: ${p.rejection_reason ?? "-"}`,
  ].join("\n")
}

export function buildStudentReturnLink(ctx: PermissionContext): string {
  const p = ctx.permission
  const url = `${ctx.appBaseUrl}/permissions/return/${p.id}`
  return [
    `[Rekapin] Siswa Kembali ke Sekolah`,
    ``,
    `${ctx.student.name} (${ctx.student.nis})`,
    `Kelas: ${ctx.classroom.name}`,
    `Izin KELUAR, disetujui ${fmtTime(p.piket_approved_at ?? p.created_at)} WIB`,
    ``,
    `Klik untuk catat kembali:`,
    url,
  ].join("\n")
}
