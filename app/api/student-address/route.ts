import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { writeActivityLog } from "@/lib/server/activity-log"

// PATCH /api/student-address — siswa mengubah alamatnya sendiri dari portal.
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const studentId = Number(body.student_id)
    const rawAddress = typeof body.address === "string" ? body.address.trim() : ""

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    if (rawAddress.length > 300) {
      return NextResponse.json(
        { error: "Alamat terlalu panjang (maksimal 300 karakter)" },
        { status: 400 }
      )
    }

    const beforeResult = await pool.query(
      `SELECT id, name, address FROM students
       WHERE id = $1 AND deleted_at IS NULL AND (status = 'aktif' OR status IS NULL)`,
      [studentId]
    )

    if (!beforeResult.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }

    const result = await pool.query(
      `UPDATE students
       SET address = $1, updated_at = now()
       WHERE id = $2 AND deleted_at IS NULL
       RETURNING id, name, address`,
      [rawAddress || null, studentId]
    )

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "students",
      entityId: studentId,
      description: `Mengubah alamat siswa ${beforeResult.rows[0].name}`,
      before: beforeResult.rows[0],
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error updating student address:", error)
    return NextResponse.json(
      { error: "Gagal memperbarui alamat" },
      { status: 500 }
    )
  }
}
