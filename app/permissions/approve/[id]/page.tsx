import { notFound } from "next/navigation"

import { pool } from "@/lib/server/db"
import {
  getPermissionById,
  getPermissionByToken,
} from "@/lib/server/permissions"

import { PermissionApprovalClient } from "./client"

interface PageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ token?: string; role?: string }>
}

export default async function PermissionApprovePage({
  params,
  searchParams,
}: PageProps) {
  const { id: idStr } = await params
  const { token, role } = await searchParams
  const id = Number(idStr)
  if (!id || !token || (role !== "mapel" && role !== "wali" && role !== "piket")) {
    notFound()
  }

  // Validasi token
  const permission = await getPermissionByToken(id, token, role)
  if (!permission) {
    return (
      <div className="mx-auto w-full max-w-md p-4">
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-800">
          <h1 className="text-lg font-semibold">Token tidak valid</h1>
          <p className="mt-1 text-sm">
            Link approval sudah pernah dipakai, kedaluwarsa, atau tidak valid.
          </p>
        </div>
      </div>
    )
  }

  // Ambil info siswa + kelas + wali
  const detailRes = await pool.query<{
    student_name: string
    student_nis: string
    classroom_name: string
    wali_name: string | null
    wali_actor_id: string | null
  }>(
    `
    SELECT s.name AS student_name, s.nis AS student_nis,
           c.name AS classroom_name, t.nama AS wali_name
    FROM students s
    JOIN classrooms c ON c.id = $2
    LEFT JOIN teachers t ON t.id = c.teacher_id
    WHERE s.id = $1
    `,
    [permission.student_id, permission.classroom_id],
  )
  const d = detailRes.rows[0]
  if (!d) notFound()

  // Untuk demo tahap 1: actor = role (guru mapel/wali/piket) generic.
  // Tahap 2: actor_id dari session login atau NIP input.
  const actorName = `${role === "mapel" ? "Guru Mapel" : role === "wali" ? "Wali Kelas" : "Guru Piket"} (via link WA)`

  return (
    <PermissionApprovalClient
      detail={{
        permission: {
          id: permission.id,
          type: permission.type,
          reason: permission.reason,
          reason_category: permission.reason_category,
          planned_return_at: permission.planned_return_at,
          status: permission.status,
          created_at: permission.created_at,
          mapel: permission.mapel_approved_at
            ? {
                approved_at: permission.mapel_approved_at,
                actor_name: permission.mapel_actor_name,
                note: permission.mapel_note,
              }
            : null,
          wali: permission.wali_approved_at
            ? {
                approved_at: permission.wali_approved_at,
                actor_name: permission.wali_actor_name,
                note: permission.wali_note,
              }
            : null,
          piket: permission.piket_approved_at
            ? {
                approved_at: permission.piket_approved_at,
                actor_name: permission.piket_actor_name,
                note: permission.piket_note,
              }
            : null,
          rejected_by: permission.rejected_by,
          rejection_reason: permission.rejection_reason,
          returned_at: permission.returned_at,
        },
        student: {
          id: permission.student_id,
          name: d.student_name,
          nis: d.student_nis,
        },
        classroom: {
          id: permission.classroom_id,
          name: d.classroom_name,
          wali_name: d.wali_name,
        },
      }}
      token={token}
      role={role}
      actorId={`wa-link-${role}`}
      actorName={actorName}
    />
  )
}
