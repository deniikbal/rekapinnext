import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { getDriveFileContent } from "@/lib/server/google-drive"
import {
  ensureStudentFilesTable,
  isWaliKelas,
} from "@/lib/server/student-files"

export const dynamic = "force-dynamic"

/**
 * GET /api/guru-berkas/[id]/download?classroom_id=X&nip=Y
 * Wali kelas mengunduh/membuka berkas siswanya sendiri.
 * Berkas tetap privat: isi file diambil server lalu di-stream ke guru.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sp = request.nextUrl.searchParams
    const classroomId = Number(sp.get("classroom_id"))
    const nip = sp.get("nip")
    const id = Number((await params).id)

    if (!classroomId || Number.isNaN(classroomId)) {
      return NextResponse.json(
        { error: "classroom_id wajib diisi" },
        { status: 400 }
      )
    }
    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }
    if (!nip?.trim()) {
      return NextResponse.json({ error: "nip wajib diisi" }, { status: 400 })
    }

    if (!(await isWaliKelas(classroomId, nip))) {
      return NextResponse.json(
        { error: "Anda bukan wali kelas untuk kelas ini" },
        { status: 403 }
      )
    }

    await ensureStudentFilesTable()

    const result = await pool.query(
      `SELECT f.drive_file_id, f.drive_file_name, f.mime_type, s.name
       FROM student_files f
       JOIN students s ON s.id = f.student_id
       WHERE f.id = $1
         AND f.deleted_at IS NULL
         AND s.deleted_at IS NULL
         AND s.classroom_id = $2`,
      [id, classroomId]
    )
    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Berkas tidak ditemukan di kelas ini" },
        { status: 404 }
      )
    }

    const row = result.rows[0] as {
      drive_file_id: string
      drive_file_name: string
      mime_type: string
      name: string
    }

    const driveFile = await getDriveFileContent(row.drive_file_id)
    if (!driveFile.body) {
      return NextResponse.json({ error: "Isi berkas kosong" }, { status: 502 })
    }

    const safeName = `${row.name}.pdf`.replace(/[^\w .\-()]/g, "_").slice(0, 140)

    return new NextResponse(driveFile.body, {
      headers: {
        "Content-Type": row.mime_type || driveFile.mimeType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "private, max-age=0, must-revalidate",
      },
    })
  } catch (error) {
    console.error("GET /api/guru-berkas/[id]/download", error)
    return NextResponse.json(
      { error: "Gagal mengunduh berkas" },
      { status: 500 }
    )
  }
}
