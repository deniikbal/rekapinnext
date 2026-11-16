import { NextRequest } from "next/server"
import { ZipArchive } from "archiver"
import QRCode from "qrcode"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"

import { pool } from "@/lib/server/db"

// GET /api/students/qrcode?student_id=<id>  → 1 PNG (preview/unduh per siswa)
// GET /api/students/qrcode?classroom_id=<id|ALL> → ZIP berisi 1 file PNG per siswa
export const runtime = "nodejs"
export const maxDuration = 300

interface StudentQrRow {
  id: number
  name: string
  nis: string | null
  classroom_id: number | null
  classroom_name: string | null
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

// QR untuk satu NIS isinya tidak pernah berubah, jadi cukup dibuat sekali lalu
// dipakai ulang dari disk. Tanpa ini, ZIP 1.400+ siswa butuh ~3 menit per unduhan.
const CACHE_DIR = path.join(process.cwd(), ".cache", "qr-nis")

async function qrPng(nis: string): Promise<Buffer> {
  const file = path.join(CACHE_DIR, `${sanitizeFilename(nis)}.png`)
  try {
    return await readFile(file)
  } catch {
    // belum ada di cache → buat
  }
  const png = await QRCode.toBuffer(nis, {
    type: "png",
    errorCorrectionLevel: "M",
    margin: 2,
    width: 600,
  })
  await mkdir(CACHE_DIR, { recursive: true })
  await writeFile(file, png)
  return png
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams

  // Mode per siswa: kembalikan satu PNG
  if (searchParams.has("student_id")) {
    return handleSingleStudent(Number(searchParams.get("student_id")))
  }

  // Mode per kelas: kembalikan ZIP
  return handleClassroomZip(searchParams.get("classroom_id") || "ALL")
}

async function handleSingleStudent(studentId: number) {
  try {
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return new Response(JSON.stringify({ error: "student_id tidak valid" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    const { rows } = await pool.query<StudentQrRow>(
      `SELECT id, name, nis, classroom_id
       FROM students
       WHERE id = $1`,
      [studentId]
    )

    const student = rows[0]
    if (!student) {
      return new Response(JSON.stringify({ error: "Siswa tidak ditemukan" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      })
    }

    const nis = (student.nis || "").trim()
    if (!nis) {
      return new Response(
        JSON.stringify({ error: "Siswa ini belum memiliki NIS" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      )
    }

    const png = await qrPng(nis)

    const filename = `${sanitizeFilename(nis)}-${sanitizeFilename(student.name)}.png`

    return new Response(new Uint8Array(png), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="${filename}"`,
        // QR untuk NIS tertentu isinya selalu sama → aman di-cache lama.
        // Ini mencegah ribuan request berulang saat halaman di-scroll/reload.
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    })
  } catch (error) {
    console.error("Error generating student QR:", error)
    return new Response(JSON.stringify({ error: "Gagal membuat QR code" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    })
  }
}

async function handleClassroomZip(classroomId: string) {
  try {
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
      `SELECT s.id, s.name, s.nis, s.classroom_id, c.name AS classroom_name
       FROM students s
       LEFT JOIN classrooms c ON c.id = s.classroom_id
       ${where}
       ORDER BY c.name ASC NULLS LAST, s.name ASC`,
      params
    )

    if (students.length === 0) {
      return new Response(
        JSON.stringify({ error: "Tidak ada siswa dengan NIS pada filter ini" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      )
    }

    let classroomLabel = "per-kelas"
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
      const png = await qrPng(nis)

      // Satu folder per kelas supaya hasil unduhan langsung rapi.
      const folder = student.classroom_name
        ? sanitizeFilename(student.classroom_name)
        : "TANPA-KELAS"
      let filename = `${folder}/${sanitizeFilename(nis)}-${sanitizeFilename(student.name)}.png`
      let suffix = 2
      while (usedNames.has(filename)) {
        filename = `${folder}/${sanitizeFilename(nis)}-${sanitizeFilename(student.name)}-${suffix}.png`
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
