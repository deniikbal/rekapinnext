import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { writeActivityLog } from "@/lib/server/activity-log"

export const runtime = "nodejs"

// ============================================================
//  PATCH /api/pendataan-hp/verify
//  Menandai data siswa sudah/belum diperiksa.
//
//  body: { student_id: number,  verified: true|false }
//     atau { student_ids: number[], verified: true|false }  (massal 1 kelas)
// ============================================================

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()

    // Dukung satu siswa maupun banyak sekaligus.
    const ids: number[] = Array.isArray(body.student_ids)
      ? body.student_ids.map((v: unknown) => Number(v)).filter(Boolean)
      : Number(body.student_id)
        ? [Number(body.student_id)]
        : []

    if (!ids.length) {
      return NextResponse.json(
        { error: "ID siswa tidak valid" },
        { status: 400 }
      )
    }

    const verified = Boolean(body.verified)
    const actor =
      typeof body.actor === "string" && body.actor.trim()
        ? body.actor.trim()
        : "Admin"

    let result
    if (verified) {
      result = await pool.query(
        `UPDATE students
         SET data_verified_at = now(), data_verified_by = $1, updated_at = now()
         WHERE id = ANY($2) AND deleted_at IS NULL
         RETURNING id, name`,
        [actor, ids]
      )
    } else {
      result = await pool.query(
        `UPDATE students
         SET data_verified_at = NULL, data_verified_by = NULL, updated_at = now()
         WHERE id = ANY($1) AND deleted_at IS NULL
         RETURNING id, name`,
        [ids]
      )
    }

    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan" },
        { status: 404 }
      )
    }

    await writeActivityLog({
      pool,
      request,
      action: "update",
      entity: "students",
      entityId: ids[0],
      description: verified
        ? `Menandai data ${result.rowCount} siswa sudah diperiksa (No. HP & Alamat)`
        : `Membatalkan tanda diperiksa ${result.rowCount} siswa (No. HP & Alamat)`,
    })

    return NextResponse.json({
      success: true,
      count: result.rowCount,
      verified,
      ids: result.rows.map((r) => Number(r.id)),
    })
  } catch (error) {
    console.error("Error PATCH /api/pendataan-hp/verify:", error)
    return NextResponse.json(
      { error: "Gagal memperbarui status pemeriksaan" },
      { status: 500 }
    )
  }
}
