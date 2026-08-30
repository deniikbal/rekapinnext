import { notFound } from "next/navigation"

import { pool } from "@/lib/server/db"
import { getPermissionById } from "@/lib/server/permissions"

import { PermissionReturnClient } from "./client"

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function PermissionReturnPage({ params }: PageProps) {
  const { id: idStr } = await params
  const id = Number(idStr)
  if (!id) notFound()

  const permission = await getPermissionById(id)
  if (!permission) notFound()

  const detailRes = await pool.query<{
    student_name: string
    student_nis: string
    classroom_name: string
  }>(
    `
    SELECT s.name AS student_name, s.nis AS student_nis, c.name AS classroom_name
    FROM students s
    JOIN classrooms c ON c.id = $2
    WHERE s.id = $1
    `,
    [permission.student_id, permission.classroom_id],
  )
  const d = detailRes.rows[0]
  if (!d) notFound()

  return (
    <PermissionReturnClient
      permissionId={permission.id}
      status={permission.status}
      studentName={d.student_name}
      studentNis={d.student_nis}
      classroomName={d.classroom_name}
      type={permission.type}
    />
  )
}
