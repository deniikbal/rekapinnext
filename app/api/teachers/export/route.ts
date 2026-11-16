import { NextRequest } from "next/server"
import ExcelJS from "exceljs"
import { headers } from "next/headers"

import { pool } from "@/lib/server/db"
import { auth } from "@/lib/auth"

interface TeacherRow {
  id: string
  nama: string
  nip: string | null
  nuptk: string | null
  jenis_kelamin: string | null
  tempat_lahir: string | null
  tanggal_lahir: string | null
  alamat_jalan: string | null
  deleted_at: string | null
}

export const runtime = "nodejs"

function genderLabel(gender: string | null): string {
  if (!gender) return "-"
  return gender === "L" ? "Laki-laki" : "Perempuan"
}

function tanggalLabel(value: string | null): string {
  if (!value) return "-"
  const tanggal = new Date(value)
  if (Number.isNaN(tanggal.getTime())) return "-"
  return tanggal.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

export async function GET(request: NextRequest) {
  try {
    // Route di bawah /api tidak otomatis tertangkap proxy, jadi penjaga sesi
    // ditulis eksplisit: data guru berisi NIP dan alamat, tidak boleh publik.
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const keyword = searchParams.get("q")?.toLowerCase().trim() || ""
    const genderFilter = searchParams.get("gender") || "ALL"
    const identityFilter = searchParams.get("identity") || "ALL"
    const status = searchParams.get("status") || "active"

    const filters: string[] = []
    if (status === "active") filters.push("deleted_at IS NULL")
    else if (status === "inactive") filters.push("deleted_at IS NOT NULL")
    const where = filters.length ? `WHERE ${filters.join(" AND ")}` : ""

    const result = await pool.query<TeacherRow>(`
      SELECT id, nama, nip, nuptk, jenis_kelamin, tempat_lahir,
             tanggal_lahir, alamat_jalan, deleted_at
      FROM teachers
      ${where}
      ORDER BY nama ASC
    `)

    const rows = result.rows.filter((teacher) => {
      if (genderFilter !== "ALL" && teacher.jenis_kelamin !== genderFilter) {
        return false
      }

      if (identityFilter === "with_nip" && !teacher.nip) return false
      if (identityFilter === "with_nuptk" && !teacher.nuptk) return false
      if (
        identityFilter === "incomplete_birth" &&
        teacher.tempat_lahir &&
        teacher.tanggal_lahir
      ) {
        return false
      }

      if (!keyword) return true

      return [
        teacher.nama,
        teacher.nip,
        teacher.nuptk,
        teacher.tempat_lahir,
        teacher.alamat_jalan,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(keyword)
    })

    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet("Data Guru")

    worksheet.columns = [
      { header: "No", key: "no", width: 6 },
      { header: "Nama", key: "nama", width: 36 },
      { header: "NIP", key: "nip", width: 22 },
      { header: "NUPTK", key: "nuptk", width: 22 },
      { header: "Jenis Kelamin", key: "jenis_kelamin", width: 16 },
      { header: "Tempat Lahir", key: "tempat_lahir", width: 24 },
      { header: "Tanggal Lahir", key: "tanggal_lahir", width: 20 },
      { header: "Alamat", key: "alamat", width: 44 },
      { header: "Status", key: "status", width: 12 },
    ]

    rows.forEach((teacher, index) => {
      worksheet.addRow({
        no: index + 1,
        nama: teacher.nama,
        nip: teacher.nip || "-",
        nuptk: teacher.nuptk || "-",
        jenis_kelamin: genderLabel(teacher.jenis_kelamin),
        tempat_lahir: teacher.tempat_lahir || "-",
        tanggal_lahir: tanggalLabel(teacher.tanggal_lahir),
        alamat: teacher.alamat_jalan || "-",
        status: teacher.deleted_at ? "Nonaktif" : "Aktif",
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
          "attachment; filename=\"data-guru.xlsx\"; filename*=UTF-8''data-guru.xlsx",
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Error exporting teachers:", error)
    return Response.json(
      { error: "Gagal mengekspor data guru" },
      { status: 500 }
    )
  }
}
