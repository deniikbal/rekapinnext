import { NextRequest } from "next/server"
import ExcelJS from "exceljs"

import { pool } from "@/lib/server/db"

interface StudentRow {
  id: number
  name: string
  nis: string | null
  nisn: string | null
  phone: string | null
  email: string | null
  classroom_id: number | null
  gender: string | null
  is_chief: boolean
  is_osis: boolean
}

interface ClassroomRow {
  id: number
  name: string
}

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const keyword = searchParams.get("q")?.toLowerCase().trim() || ""
    const classroomFilter = searchParams.get("classroom_id") || "ALL"
    const genderFilter = searchParams.get("gender") || "ALL"
    const roleFilter = searchParams.get("role") || "ALL"

    const [studentsResult, classroomsResult] = await Promise.all([
      pool.query<StudentRow>(
        `SELECT id, name, nis, nisn, phone, email, classroom_id, gender, is_chief, is_osis
         FROM students
         WHERE deleted_at IS NULL AND status = 'aktif'
         ORDER BY name ASC`
      ),
      pool.query<ClassroomRow>(
        `SELECT id, name FROM classrooms ORDER BY name ASC`
      ),
    ])

    const classroomMap = new Map(
      classroomsResult.rows.map((classroom) => [classroom.id, classroom.name])
    )

    function organizationRole(student: StudentRow): string {
      const isSekretaris = student.is_chief
      const isOsis = student.is_osis
      if (isSekretaris && isOsis) return "osis,sekretaris"
      if (isOsis) return "osis"
      if (isSekretaris) return "sekretaris"
      return "none"
    }

    function roleLabel(role: string): string {
      if (role === "osis,sekretaris") return "OSIS Sekretaris"
      if (role === "sekretaris") return "Sekretaris"
      if (role === "osis") return "OSIS"
      return "Tidak ada"
    }

    function genderLabel(gender: string | null): string {
      if (!gender) return "-"
      return gender === "L" ? "Laki-laki" : "Perempuan"
    }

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

        if (roleFilter !== "ALL") {
          if (roleFilter === "sekretaris" && !student.is_chief) return false
          if (roleFilter === "osis" && !student.is_osis) return false
          if (roleFilter === "none" && (student.is_chief || student.is_osis))
            return false
        }

        if (!keyword) return true

        return [
          student.name,
          student.nis,
          student.nisn,
          student.phone,
          student.email,
          classroomMap.get(student.classroom_id || 0),
          genderLabel(student.gender),
          roleLabel(organizationRole(student)),
        ]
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
    const worksheet = workbook.addWorksheet("Data Siswa")

    worksheet.columns = [
      { header: "No", key: "no", width: 6 },
      { header: "NIS", key: "nis", width: 18 },
      { header: "NISN", key: "nisn", width: 18 },
      { header: "Nama", key: "nama", width: 36 },
      { header: "No HP", key: "no_hp", width: 18 },
      { header: "Kelas", key: "kelas", width: 24 },
    ]

    rows.forEach((student, index) => {
      worksheet.addRow({
        no: index + 1,
        nis: student.nis || "-",
        nisn: student.nisn || "-",
        nama: student.name,
        no_hp: student.phone || "-",
        kelas: classroomMap.get(student.classroom_id || 0) || "-",
      })
    })

    worksheet.getRow(1).font = { bold: true }
    worksheet.getRow(1).alignment = { horizontal: "center" }

    const buffer = await workbook.xlsx.writeBuffer()

    return new Response(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          "attachment; filename=\"data-siswa.xlsx\"; filename*=UTF-8''data-siswa.xlsx",
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Error exporting students:", error)
    return Response.json(
      { error: "Gagal mengekspor data siswa" },
      { status: 500 }
    )
  }
}
