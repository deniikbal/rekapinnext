import { NextRequest, NextResponse } from "next/server"
import ExcelJS from "exceljs"

import { pool } from "@/lib/server/db"
import { getCurrentActor, writeActivityLog } from "@/lib/server/activity-log"
import { ensureStudentFilesTable } from "@/lib/server/student-files"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const ALLOWED_ROLES = new Set(["admin", "kesiswaan", "guru_bk"])

/**
 * GET /api/student-files/export?classroom_id=&q=&status=belum|sudah
 * Menghasilkan file Excel daftar siswa (default: belum unggah) dalam cakupan
 * kelas + pencarian yang sedang aktif di halaman Berkas Siswa.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await getCurrentActor(pool, request)
    const role = actor.role?.toLowerCase() ?? ""
    if (!ALLOWED_ROLES.has(role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await ensureStudentFilesTable()

    const params = request.nextUrl.searchParams
    const classroomId = Number(params.get("classroom_id") ?? "")
    const hasClassroom = classroomId > 0 && !Number.isNaN(classroomId)
    const search = params.get("q")?.trim() ?? ""
    const status = params.get("status") === "sudah" ? "sudah" : "belum"

    const result = await pool.query(
      `SELECT s.id, s.name, s.nis, s.nisn, s.classroom_id,
              COALESCE(c.name, '-') AS classroom_name,
              EXISTS (
                SELECT 1 FROM student_files f
                WHERE f.student_id = s.id
                  AND f.category = 'unggahan_siswa'
                  AND f.deleted_at IS NULL
              ) AS sudah_unggah
       FROM students s
       LEFT JOIN classrooms c ON c.id = s.classroom_id AND c.deleted_at IS NULL
       WHERE s.deleted_at IS NULL
         AND (s.status = 'aktif' OR s.status IS NULL)
         AND ($1::bigint IS NULL OR s.classroom_id = $1::bigint)
         AND (
           $2::text = ''
           OR s.name ILIKE $2
           OR s.nis ILIKE $2
           OR s.nisn ILIKE $2
         )
       ORDER BY s.classroom_id NULLS LAST, s.name ASC`,
      [hasClassroom ? classroomId : null, search ? `%${search}%` : ""]
    )

    const students = result.rows.filter((row) =>
      status === "sudah" ? row.sudah_unggah : !row.sudah_unggah
    )

    const kelasScope = hasClassroom
      ? String(result.rows[0]?.classroom_name ?? "kelas")
      : "semua-kelas"

    const workbook = new ExcelJS.Workbook()
    workbook.creator = "Rekapin"
    workbook.created = new Date()

    const sheetName =
      status === "sudah" ? "Sudah Unggah" : "Belum Unggah"
    const worksheet = workbook.addWorksheet(sheetName)

    worksheet.columns = [
      { header: "No", key: "no", width: 6 },
      { header: "Nama Siswa", key: "nama", width: 36 },
      { header: "NIS", key: "nis", width: 16 },
      { header: "NISN", key: "nisn", width: 16 },
      { header: "Kelas", key: "kelas", width: 14 },
      { header: "Nama File Diperlukan", key: "file", width: 36 },
      { header: "Status", key: "status", width: 16 },
    ]

    students.forEach((student, index) => {
      worksheet.addRow({
        no: index + 1,
        nama: student.name,
        nis: student.nis || "-",
        nisn: student.nisn || "-",
        kelas: student.classroom_name,
        file: `${String(student.name).trim()}.pdf`,
        status: student.sudah_unggah ? "Sudah unggah" : "Belum unggah",
      })
    })

    worksheet.getRow(1).font = { bold: true }
    worksheet.getRow(1).alignment = { horizontal: "center" }
    worksheet.views = [{ state: "frozen", ySplit: 1 }]

    const buffer = await workbook.xlsx.writeBuffer()

    const slugKelas = kelasScope
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
    const tanggal = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .format(new Date())
      .replace(/-/g, "")
    const fileName = `${status}-unggah-${slugKelas || "semua-kelas"}-${tanggal}.xlsx`

    void writeActivityLog({
      pool,
      request,
      action: "export",
      entity: "student_file",
      description: `Export daftar ${status} unggah berkas (${kelasScope}, ${students.length} siswa)`,
    })

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("GET /api/student-files/export", error)
    return NextResponse.json(
      { error: "Gagal mengekspor daftar berkas" },
      { status: 500 }
    )
  }
}
