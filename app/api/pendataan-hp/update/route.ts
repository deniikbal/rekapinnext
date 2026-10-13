import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { writeActivityLog } from "@/lib/server/activity-log"

export const runtime = "nodejs"

// ============================================================
//  PATCH /api/pendataan-hp/update
//  Edit cepat No. HP & Alamat dari dashboard pendataan.
//  body: { student_id: number, phone: string, address: string }
// ============================================================

function normalizePhone(raw: unknown) {
  const value = typeof raw === "string" ? raw.trim() : ""
  if (!value) return { value: "", error: null as string | null }
  const digits = value.replace(/[^\d]/g, "")
  if (digits.length < 8 || digits.length > 15) {
    return { value: "", error: "Nomor HP harus 8-15 digit angka." }
  }
  return { value: digits, error: null as string | null }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const studentId = Number(body.student_id)

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid." },
        { status: 400 }
      )
    }

    const phone = normalizePhone(body.phone)
    if (phone.error) {
      return NextResponse.json({ error: phone.error }, { status: 400 })
    }

    const address =
      typeof body.address === "string" ? body.address.trim() : ""

    if (address.length > 300) {
      return NextResponse.json(
        { error: "Alamat terlalu panjang (maksimal 300 karakter)." },
        { status: 400 }
      )
    }

    const before = await pool.query(
      `SELECT id, name, phone, address FROM students
       WHERE id = $1 AND deleted_at IS NULL`,
      [studentId]
    )

    if (!before.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan." },
        { status: 404 }
      )
    }

    const { rows } = await pool.query(
      `UPDATE students
       SET phone = $1, address = $2, updated_at = now()
       WHERE id = $3 AND deleted_at IS NULL
       RETURNING id, name, phone, address`,
      [phone.value || null, address || null, studentId]
    )

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "students",
      entityId: studentId,
      description: `Mengubah No. HP & Alamat siswa ${before.rows[0].name} dari dashboard pendataan`,
      before: before.rows[0],
      after: rows[0],
    })

    return NextResponse.json({
      id: rows[0].id,
      name: rows[0].name,
      phone: rows[0].phone ?? "",
      address: rows[0].address ?? "",
      has_phone: Boolean(rows[0].phone && String(rows[0].phone).trim()),
      has_address: Boolean(rows[0].address && String(rows[0].address).trim()),
    })
  } catch (error) {
    console.error("Error PATCH /api/pendataan-hp/update:", error)
    return NextResponse.json(
      { error: "Gagal menyimpan data." },
      { status: 500 }
    )
  }
}
