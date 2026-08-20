import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

import { writeActivityLog } from "@/lib/server/activity-log"

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const studentId = Number(body.student_id)
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : ""

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    const phone = rawPhone ? normalizePhone(rawPhone) : ""

    if (rawPhone && !phone) {
      return NextResponse.json(
        { error: "Format nomor HP tidak valid. Gunakan 8-15 digit angka." },
        { status: 400 }
      )
    }

    const beforeResult = await pool.query(
      `SELECT id, name, phone FROM students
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
       SET phone = $1, updated_at = now()
       WHERE id = $2 AND deleted_at IS NULL
       RETURNING id, name, phone`,
      [phone || null, studentId]
    )

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "students",
      entityId: studentId,
      description: `Mengubah no. HP siswa ${beforeResult.rows[0].name}`,
      before: beforeResult.rows[0],
      after: result.rows[0],
    })

    return NextResponse.json(result.rows[0])
  } catch (error) {
    console.error("Error updating student phone:", error)
    return NextResponse.json(
      { error: "Gagal memperbarui nomor HP" },
      { status: 500 }
    )
  }
}

function normalizePhone(value: string) {
  const digits = value.replace(/[^\d]/g, "")

  if (digits.length < 8 || digits.length > 15) return ""

  if (digits.startsWith("0")) {
    return `+62${digits.slice(1)}`
  }
  if (digits.startsWith("62")) {
    return `+${digits}`
  }
  return digits
}
