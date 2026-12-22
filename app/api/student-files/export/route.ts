import { NextRequest, NextResponse } from "next/server"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { pool } from "@/lib/server/db"
import { getCurrentActor, writeActivityLog } from "@/lib/server/activity-log"
import { ensureStudentFilesTable } from "@/lib/server/student-files"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const ALLOWED_ROLES = new Set(["admin", "kesiswaan", "guru_bk"])

/**
 * GET /api/student-files/export?classroom_id=&q=&status=belum|sudah
 * Menghasilkan PDF daftar siswa (default: belum unggah) dalam cakupan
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
      : "Semua Kelas"

    // jsPDF: di Node, default-nya objek namespace; class-nya di mod.jsPDF.
    const jspdfMod = await import("jspdf")
    const JsPDFCtor =
      typeof jspdfMod.default === "function"
        ? jspdfMod.default
        : jspdfMod.jsPDF
    const doc = new JsPDFCtor({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    })

    const pageWidth = 210
    const pageBottom = 285
    const left = 15
    const contentWidth = 180

    // Kop surat dari aset publik (fallback: header teks).
    let y = 12
    try {
      const kopPath = join(process.cwd(), "public", "kopsurat.png")
      const kopBase64 = readFileSync(kopPath).toString("base64")
      doc.addImage(
        `data:image/png;base64,${kopBase64}`,
        "PNG",
        left,
        y,
        contentWidth,
        32
      )
      y += 36
    } catch {
      doc.setFont("helvetica", "bold")
      doc.setFontSize(13)
      doc.text("SMAN 1 BANTARUJEG", pageWidth / 2, y + 4, { align: "center" })
      doc.setFont("helvetica", "normal")
      doc.setFontSize(9)
      doc.text(
        "Jl. Raya Bantarujeg - Majalengka, Jawa Barat",
        pageWidth / 2,
        y + 9,
        { align: "center" }
      )
      doc.setLineWidth(0.5)
      doc.line(left, y + 12, left + contentWidth, y + 12)
      y += 16
    }

    const title =
      status === "sudah"
        ? "Daftar Siswa Sudah Unggah Berkas"
        : "Daftar Siswa Belum Unggah Berkas"
    doc.setFont("helvetica", "bold")
    doc.setFontSize(12)
    doc.text(title, pageWidth / 2, y + 5, { align: "center" })

    const todayLabel = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date())
    doc.setFont("helvetica", "normal")
    doc.setFontSize(10)
    doc.text(
      `Kelas: ${kelasScope}  ·  Dicetak: ${todayLabel}`,
      pageWidth / 2,
      y + 11,
      { align: "center" }
    )
    y += 18

    // Tabel: No | NIS | NISN | Nama Siswa | Kelas | Nama File Diperlukan
    const columns = [
      { label: "No", width: 10, align: "center" as const },
      { label: "NIS", width: 24, align: "left" as const },
      { label: "NISN", width: 24, align: "left" as const },
      { label: "Nama Siswa", width: 60, align: "left" as const },
      { label: "Kelas", width: 22, align: "left" as const },
      { label: "Nama File Diperlukan", width: 40, align: "left" as const },
    ]

    function drawHeader() {
      doc.setFillColor(235, 235, 235)
      doc.rect(left, y, contentWidth, 7, "F")
      doc.setFont("helvetica", "bold")
      doc.setFontSize(8.5)
      let x = left
      for (const col of columns) {
        doc.text(col.label, x + 2, y + 4.8)
        x += col.width
      }
      y += 7
    }

    function ensureSpace(rows: number) {
      if (y + rows > pageBottom) {
        doc.addPage()
        y = 15
        drawHeader()
      }
    }

    drawHeader()
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)

    const rowHeight = 6
    students.forEach((student, index) => {
      ensureSpace(rowHeight)
      const values = [
        String(index + 1),
        String(student.nis || "-"),
        String(student.nisn || "-"),
        String(student.name),
        String(student.classroom_name || "-"),
        `${String(student.name).trim()}.pdf`,
      ]
      let x = left
      doc.setDrawColor(210, 210, 210)
      doc.line(left, y + rowHeight, left + contentWidth, y + rowHeight)
      columns.forEach((col, i) => {
        const text = values[i]
        const textWidth = doc.getTextWidth(text)
        if (col.align === "center") {
          doc.text(text, x + col.width / 2 - textWidth / 2, y + 4.2)
        } else {
          let clipped = text
          const maxWidth = col.width - 4
          while (doc.getTextWidth(clipped) > maxWidth && clipped.length > 1) {
            clipped = clipped.slice(0, -2) + "…"
          }
          doc.text(clipped, x + 2, y + 4.2)
        }
        x += col.width
      })
      y += rowHeight
    })

    y += 8
    ensureSpace(10)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(9.5)
    doc.text(`Jumlah siswa: ${students.length}`, left, y + 4)

    const buffer = doc.output("arraybuffer")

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
    const fileName = `${status}-unggah-berkas-${slugKelas || "semua-kelas"}-${tanggal}.pdf`

    void writeActivityLog({
      pool,
      request,
      action: "export",
      entity: "student_file",
      description: `Export PDF daftar ${status} unggah berkas (${kelasScope}, ${students.length} siswa)`,
    })

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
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
