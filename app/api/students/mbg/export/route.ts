import { NextRequest } from "next/server"
import ExcelJS from "exceljs"

import { pool } from "@/lib/server/db"

interface StudentRow {
  id: number
  name: string
  nis: string | null
  nisn: string | null
  birth_date: string | null
  gender: string | null
  classroom_id: number | null
}

export const runtime = "nodejs"

/** "2008-01-15" -> "15/01/2008" (format tanggal yang diminta berkas MBG). */
function tanggalLahir(value: string | null): string {
  if (!value) return ""
  const [y, m, d] = String(value).slice(0, 10).split("-")
  if (!y || !m || !d) return ""
  return `${d}/${m}/${y}`
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const keyword = searchParams.get("q")?.toLowerCase().trim() || ""
    const classroomFilter = searchParams.get("classroom_id") || "ALL"
    const genderFilter = searchParams.get("gender") || "ALL"

    const [studentsResult, classroomsResult] = await Promise.all([
      pool.query<StudentRow>(
        `SELECT s.id, s.name, s.nis, s.nisn,
                to_char(s.dob, 'YYYY-MM-DD') AS birth_date,
                s.gender, s.classroom_id
         FROM students s
         WHERE s.deleted_at IS NULL AND s.status = 'aktif'
         ORDER BY s.name ASC`
      ),
      pool.query<{ id: number; name: string }>(
        `SELECT id, name FROM classrooms ORDER BY name ASC`
      ),
    ])

    const classroomMap = new Map(
      classroomsResult.rows.map((classroom) => [classroom.id, classroom.name])
    )

    const rows = studentsResult.rows
      .filter((student) => {
        if (
          classroomFilter !== "ALL" &&
          String(student.classroom_id) !== classroomFilter
        ) {
          return false
        }
        if (genderFilter !== "ALL" && student.gender !== genderFilter) {
          return false
        }
        if (!keyword) return true
        return [student.name, student.nis, student.nisn]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      })
      .sort((a, b) => {
        const kelasA = classroomMap.get(a.classroom_id || 0) || ""
        const kelasB = classroomMap.get(b.classroom_id || 0) || ""
        return (
          kelasA.localeCompare(kelasB, "id", {
            numeric: true,
            sensitivity: "base",
          }) || a.name.localeCompare(b.name, "id")
        )
      })

    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet("Data MBG")

    worksheet.columns = [
      { header: "Nama Lengkap", key: "nama", width: 34 },
      { header: "Tanggal Lahir", key: "tanggal_lahir", width: 16 },
      { header: "Jenis Kelamin", key: "jenis_kelamin", width: 14 },
      { header: "NIK", key: "nik", width: 22 },
      { header: "Tipe Data", key: "tipe_data", width: 14 },
      { header: "NIS", key: "nis", width: 16 },
      { header: "Kelas", key: "kelas", width: 14 },
    ]

    rows.forEach((student) => {
      worksheet.addRow({
        nama: student.name,
        tanggal_lahir: tanggalLahir(student.birth_date),
        jenis_kelamin:
          student.gender === "L" ? "L" : student.gender === "P" ? "P" : "",
        // ponytail: tabel students belum punya kolom NIK, jadi dikosongkan.
        // Tambah saat kolomnya ada: SELECT s.nik, lalu student.nik di sini.
        nik: "",
        tipe_data: "Siswa",
        nis: student.nis || "",
        kelas: classroomMap.get(student.classroom_id || 0) || "",
      })
    })

    worksheet.getRow(1).font = { bold: true }
    worksheet.getRow(1).alignment = { horizontal: "center" }
    worksheet.views = [{ state: "frozen", ySplit: 1 }]

    const buffer = await workbook.xlsx.writeBuffer()

    return new Response(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="data-mbg.xlsx"; filename*=UTF-8\'\'data-mbg.xlsx',
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Error exporting MBG:", error)
    return Response.json(
      { error: "Gagal mengekspor data MBG" },
      { status: 500 }
    )
  }
}
