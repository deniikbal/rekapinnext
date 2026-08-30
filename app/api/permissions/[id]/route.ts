import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { getPermissionById } from "@/lib/server/permissions"

/**
 * GET detail izin. Untuk halaman approval publik dan admin view.
 * Public access (return hanya info yang diperlukan untuk approval).
 * Tambahkan cek admin untuk info internal lain.
 */
export async function GET(
  _request: NextRequest,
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

  const detail = await pool.query<{
    student_name: string
    student_nis: string
    classroom_name: string
    wali_name: string | null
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
  const d = detail.rows[0]

  return NextResponse.json({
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
      name: d?.student_name,
      nis: d?.student_nis,
    },
    classroom: {
      id: permission.classroom_id,
      name: d?.classroom_name,
      wali_name: d?.wali_name,
    },
  })
}
