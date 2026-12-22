import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { getCurrentActor } from "@/lib/server/activity-log"
import { getDriveFileContent } from "@/lib/server/google-drive"
import { ensureStudentFilesTable } from "@/lib/server/student-files"

const ALLOWED_ROLES = new Set(["admin", "kesiswaan", "guru_bk"])

/**
 * GET /api/student-files/[id]/download
 * Stream berkas dari Google Drive lewat server supaya file tetap privat
 * (tidak perlu di-share "anyone with link").
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor(pool, request)
    const role = actor.role?.toLowerCase() ?? ""
    if (!ALLOWED_ROLES.has(role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureStudentFilesTable()

    const id = Number((await params).id)
    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    const result = await pool.query(
      `SELECT drive_file_id, drive_file_name, mime_type
       FROM student_files
       WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    )
    if (!result.rowCount) {
      return NextResponse.json(
        { error: "Berkas tidak ditemukan" },
        { status: 404 }
      )
    }

    const row = result.rows[0] as {
      drive_file_id: string
      drive_file_name: string
      mime_type: string
    }

    const driveFile = await getDriveFileContent(row.drive_file_id)
    if (!driveFile.body) {
      return NextResponse.json(
        { error: "Isi berkas kosong" },
        { status: 502 }
      )
    }

    const safeName = (row.drive_file_name || "berkas")
      .replace(/[^\w .\-()]/g, "_")
      .slice(0, 120)

    return new NextResponse(driveFile.body, {
      headers: {
        "Content-Type": row.mime_type || driveFile.mimeType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "private, max-age=0, must-revalidate",
      },
    })
  } catch (error) {
    console.error("GET /api/student-files/[id]/download", error)
    return NextResponse.json(
      { error: "Gagal mengunduh berkas" },
      { status: 500 }
    )
  }
}
