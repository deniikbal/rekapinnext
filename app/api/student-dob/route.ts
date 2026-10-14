import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { writeActivityLog } from "@/lib/server/activity-log"

export const runtime = "nodejs"

// ============================================================
//  PATCH /api/student-dob — siswa memperbaiki tanggal lahir sendiri
//  body: { student_id: number, dob: "YYYY-MM-DD" }
//  Banyak ditemukan tanggal lahir yang salah, jadi siswa boleh
//  memperbaikinya sendiri dari portal. Perubahan dicatat di activity log.
// ============================================================

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const studentId = Number(body.student_id)
    const rawDob = typeof body.dob === "string" ? body.dob.trim() : ""

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    if (!rawDob) {
      return NextResponse.json(
        { error: "Tanggal lahir wajib diisi" },
        { status: 400 }
      )
    }

    // Format harus YYYY-MM-DD dan tanggalnya harus benar-benar ada.
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDob)
    if (!match) {
      return NextResponse.json(
        { error: "Format tanggal lahir tidak valid" },
        { status: 400 }
      )
    }

    const [, y, m, d] = match
    const year = Number(y)
    const month = Number(m)
    const day = Number(d)

    const parsed = new Date(Date.UTC(year, month - 1, day))
    const isRealDate =
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day

    if (!isRealDate) {
      return NextResponse.json(
        { error: "Tanggal lahir tidak valid (tanggal tidak ada)" },
        { status: 400 }
      )
    }

    const nowYear = new Date().getFullYear()
    if (year < 1950 || year > nowYear) {
      return NextResponse.json(
        { error: `Tahun lahir harus antara 1950 dan ${nowYear}` },
        { status: 400 }
      )
    }

    const before = await pool.query(
      `SELECT id, name, dob FROM students
       WHERE id = $1 AND deleted_at IS NULL
         AND (status = 'aktif' OR status IS NULL)`,
      [studentId]
    )

    if (!before.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }

    const result = await pool.query(
      `UPDATE students
       SET dob = $1, updated_at = now()
       WHERE id = $2 AND deleted_at IS NULL
       RETURNING id, name, to_char(dob, 'YYYY-MM-DD') AS dob`,
      [rawDob, studentId]
    )

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "students",
      entityId: studentId,
      description: `Siswa ${before.rows[0].name} memperbaiki tanggal lahir dari portal`,
      before: { dob: before.rows[0].dob },
      after: { dob: result.rows[0].dob },
    })

    return NextResponse.json({
      id: result.rows[0].id,
      dob: result.rows[0].dob,
    })
  } catch (error) {
    console.error("Error PATCH /api/student-dob:", error)
    return NextResponse.json(
      { error: "Gagal memperbarui tanggal lahir" },
      { status: 500 }
    )
  }
}
