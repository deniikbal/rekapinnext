import { NextRequest, NextResponse } from "next/server"
import { pool } from "@/lib/server/db"

// GET: daftar siswa sekretaris (organization_role) untuk suatu kelas.
// Dipakai UI untuk preview sebelum kirim (modal konfirmasi).
// Tidak ada efek samping.
export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams
    const classroomId = Number(sp.get("classroom_id"))
    if (!classroomId || Number.isNaN(classroomId)) {
      return NextResponse.json(
        { error: "classroom_id wajib diisi" },
        { status: 400 }
      )
    }

    const classRes = await pool.query(
      `SELECT id, name FROM classrooms WHERE id = $1 AND deleted_at IS NULL`,
      [classroomId]
    )
    if (classRes.rows.length === 0) {
      return NextResponse.json(
        { error: "Kelas tidak ditemukan" },
        { status: 404 }
      )
    }

    const secRes = await pool.query(
      `
      SELECT
        s.id, s.name, s.phone, s.organization_role, s.nis
      FROM students s
      WHERE s.classroom_id = $1
        AND s.deleted_at IS NULL
        AND s.status = 'aktif'
        AND s.organization_role IN ('sekretaris', 'osis,sekretaris')
      ORDER BY s.organization_role DESC, s.name ASC
      `,
      [classroomId]
    )

    return NextResponse.json({
      classroom_id: classRes.rows[0].id,
      classroom_name: classRes.rows[0].name,
      secretaries: secRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        nis: r.nis,
        phone: r.phone ?? "",
        has_phone: !!(r.phone && r.phone.trim()),
        role: r.organization_role,
      })),
    })
  } catch (error) {
    console.error("Error listing secretaries:", error)
    return NextResponse.json(
      { error: "Gagal mengambil data sekretaris" },
      { status: 500 }
    )
  }
}
