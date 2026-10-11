import { NextRequest } from "next/server"
import { ZipArchive } from "archiver"
import QRCode from "qrcode"

import { pool } from "@/lib/server/db"

// GET /api/students/qrcode?classroom_id=<id|ALL>
// Menghasilkan ZIP berisi 1 file PNG per siswa (QR = NIS). Nama file: <NIS>-<Nama>.png
export const runtime = "nodejs"
export const maxDuration = 300

interface StudentQrRow {
  id: number
  name: string
  nis: string | null
  classroom_id: number | null
}

function sanitizeFilename(value: string) {
  return (
    value
      .normalize("NFKD")
      .replace(/[^\w\s.-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 80) || "siswa"
  )
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const classroomId = searchParams.get("classroom_id") || "ALL"

    const params: unknown[] = []
    let where = "WHERE s.deleted_at IS NULL AND s.status = 'aktif' AND s.nis IS NOT NULL AND btrim(s.nis) <> ''"

    if (classroomId !== "ALL") {
      const parsed = Number(classroomId)
      if (!Number.isInteger(parsed) || parsed <= 0) {
        return new Response(
          JSON.stringify({ error: "classroom_id tidak valid" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        )
      }
      params.push(parsed)
      where += ` AND s.classroom_id = $${params.length}`
    }

    const { rows: students } = await pool.query<StudentQrRow>(
      `SELECT s.id, s.name, s.nis, s.classroom_id
       FROM students s
       ${where}
       ORDER BY s.classroom_id ASC NULLS LAST, s.name ASC`,
      params
    )

    if (students.length === 0) {
      return new Response(
        JSON.stringify({ error: "Tidak ada siswa dengan NIS pada filter ini" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      )
    }

    let classroomLabel = "Semua-Kelas"
    if (classroomId !== "ALL") {
      const { rows } = await pool.query<{ name: string }>(
        `SELECT name FROM classrooms WHERE id = $1`,
        [Number(classroomId)]
      )
      if (rows[0]?.name) classroomLabel = sanitizeFilename(rows[0].name)
    }

    // Ring buffer sederhana: kumpulkan chunk lalu susun Response stream.
    const chunks: Buffer[] = []
    let totalBytes = 0
    const archive = new ZipArchive({ zlib: { level: 6 } })

    archive.on("data", (chunk: Buffer) => {
      chunks.push(chunk)
      totalBytes += chunk.length
    })

    // Encode QR satu per satu (serial, hemat memori)
    const usedNames = new Set<string>()
    for (const student of students) {
      const nis = (student.nis || "").trim()
      const png = await QRCode.toBuffer(nis, {
        type: "png",
        errorCorrectionLevel: "M",
        margin: 2,
        width: 600,
      })

      let filename = `${sanitizeFilename(nis)}-${sanitizeFilename(student.name)}.png`
      let suffix = 2
      while (usedNames.has(filename)) {
        filename = `${sanitizeFilename(nis)}-${sanitizeFilename(student.name)}-${suffix}.png`
        suffix += 1
      }
      usedNames.add(filename)

      archive.append(png, { name: filename })
    }

    await archive.finalize()

    const buffer = Buffer.concat(chunks, totalBytes)
    const zipName = `qr-nis-${classroomLabel}.zip`

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${zipName}"`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Error generating student QR zip:", error)
    return new Response(
      JSON.stringify({ error: "Gagal membuat QR code" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    )
  }
}
