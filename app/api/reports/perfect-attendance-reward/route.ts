import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

// Cek apakah siswa sudah punya reward_type tertentu (default: 31 = Kehadiran 100% 2 bulan)
// Dipakai di tab "Kehadiran 100%" untuk disable tombol "Beri Penghargaan" kalau sudah dikasih.
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const studentIdsParam = searchParams.get("student_ids")
    const rewardTypeId = Number(searchParams.get("reward_type_id")) || 31

    if (!studentIdsParam) {
      return NextResponse.json(
        { error: "student_ids wajib diisi" },
        { status: 400 }
      )
    }

    const studentIds = studentIdsParam
      .split(",")
      .map((id) => Number(id.trim()))
      .filter((id) => !Number.isNaN(id) && id > 0)

    if (studentIds.length === 0) {
      return NextResponse.json(
        { error: "student_ids tidak valid" },
        { status: 400 }
      )
    }

    const result = await pool.query(
      `
      SELECT DISTINCT r.student_id
      FROM rewards r
      WHERE r.reward_type_id = $1
        AND r.deleted_at IS NULL
        AND r.student_id = ANY($2::bigint[])
      `,
      [rewardTypeId, studentIds]
    )

    const rewardedIds = new Set(result.rows.map((r) => Number(r.student_id)))

    return NextResponse.json({
      reward_type_id: rewardTypeId,
      rewarded: studentIds.filter((id) => rewardedIds.has(id)),
    })
  } catch (error) {
    console.error("Error checking perfect attendance reward status:", error)
    return NextResponse.json(
      { error: "Failed to check reward status" },
      { status: 500 }
    )
  }
}
