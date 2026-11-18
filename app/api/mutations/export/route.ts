import ExcelJS from "exceljs"
import { headers } from "next/headers"

import { pool } from "@/lib/server/db"
import { auth } from "@/lib/auth"

export const runtime = "nodejs"

interface MutationRow {
  id: number
  name: string
  nis: string | null
  gender: string | null
  status: string
  mutation_reason: string | null
  mutation_date: string | null
  created_at: string | null
  classroom_name: string | null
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

export async function GET() {
  try {
    // Route /api tidak otomatis dijaga proxy, jadi sesi diperiksa eksplisit.
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await pool.query<MutationRow>(`
      SELECT
        s.id,
        s.name,
        s.nis,
        s.gender,
        s.status,
        s.mutation_reason,
        s.mutation_date,
        s.created_at,
        c.name AS classroom_name
      FROM students s
      LEFT JOIN classrooms c ON c.id = s.classroom_id
      WHERE
        s.deleted_at IS NULL
        AND s.status <> 'aktif'
        AND s.status <> 'lulus'
      ORDER BY s.created_at DESC NULLS LAST, s.name ASC
    `)

    const workbook = new ExcelJS.Workbook()
    workbook.creator = "SIGAP"
    workbook.created = new Date()

    const worksheet = workbook.addWorksheet("Mutasi & Keluar")
    worksheet.columns = [
      { header: "No", key: "no", width: 6 },
      { header: "Nama", key: "nama", width: 34 },
      { header: "NIS", key: "nis", width: 16 },
      { header: "Jenis Kelamin", key: "jenis_kelamin", width: 16 },
      { header: "Kelas", key: "kelas", width: 14 },
      { header: "Status", key: "status", width: 12 },
      { header: "Alasan", key: "alasan", width: 40 },
      { header: "Tanggal Mutasi", key: "tanggal_mutasi", width: 20 },
      { header: "Dicatat Pada", key: "dicatat", width: 20 },
    ]

    result.rows.forEach((siswa, index) => {
      worksheet.addRow({
        no: index + 1,
        nama: siswa.name,
        nis: siswa.nis || "-",
        jenis_kelamin:
          siswa.gender === "L"
            ? "Laki-laki"
            : siswa.gender === "P"
              ? "Perempuan"
              : "-",
        kelas: siswa.classroom_name || "-",
        status: siswa.status === "mutasi" ? "Mutasi" : "Keluar",
        alasan: siswa.mutation_reason || "-",
        tanggal_mutasi: tanggalLabel(siswa.mutation_date),
        dicatat: tanggalLabel(siswa.created_at),
      })
    })

    worksheet.getRow(1).font = { bold: true }
    worksheet.getRow(1).alignment = { horizontal: "center" }
    worksheet.views = [{ state: "frozen", ySplit: 1 }]

    const buffer = await workbook.xlsx.writeBuffer()
    const namaFile = `data-mutasi-${new Date().toISOString().slice(0, 10)}.xlsx`

    return new Response(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${namaFile}"; filename*=UTF-8''${namaFile}`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Error exporting mutations:", error)
    return Response.json(
      { error: "Gagal mengekspor data mutasi" },
      { status: 500 }
    )
  }
}
