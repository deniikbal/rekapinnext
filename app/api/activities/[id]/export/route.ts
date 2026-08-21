import { NextRequest, NextResponse } from "next/server"
import ExcelJS from "exceljs"

import { pool } from "@/lib/server/db"
import { requireAdmin } from "@/lib/server/activity-log"
import { ensureActivitiesTables } from "@/lib/server/activities"

export const runtime = "nodejs"

interface AttendanceRow {
  classroom_name: string
  nis: string | null
  student_name: string
  status: string | null
}

interface Params {
  params: Promise<{ id: string }>
}

function compareNatural(a: string, b: string) {
  return a.localeCompare(b, "id", { numeric: true, sensitivity: "base" })
}

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await ensureActivitiesTables()

    const actor = await requireAdmin(pool)
    if (!actor) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const activityId = Number(id)

    if (!activityId || Number.isNaN(activityId)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 })
    }

    const activityResult = await pool.query(
      `SELECT id, is_all_classes FROM activities
       WHERE id = $1 AND deleted_at IS NULL`,
      [activityId]
    )
    if (!activityResult.rows[0]) {
      return NextResponse.json(
        { error: "Kegiatan tidak ditemukan" },
        { status: 404 }
      )
    }

    const isAllClasses = Boolean(activityResult.rows[0].is_all_classes)

    const attendanceResult = await pool.query<AttendanceRow>(
      `SELECT
         c.name AS classroom_name,
         s.nis,
         s.name AS student_name,
         aa.status
       FROM classrooms c
       JOIN students s
         ON s.classroom_id = c.id
         AND s.deleted_at IS NULL
         AND (s.status = 'aktif' OR s.status IS NULL)
       LEFT JOIN activity_attendance aa
         ON aa.student_id = s.id AND aa.activity_id = $1
       WHERE c.deleted_at IS NULL
         AND (
           $2::boolean = true
           OR c.id IN (SELECT classroom_id FROM activity_classrooms WHERE activity_id = $1)
         )
       ORDER BY c.name ASC, s.name ASC`,
      [activityId, isAllClasses]
    )

    const byClass = new Map<string, AttendanceRow[]>()
    for (const row of attendanceResult.rows) {
      const list = byClass.get(row.classroom_name) || []
      list.push(row)
      byClass.set(row.classroom_name, list)
    }

    const classNames = [...byClass.keys()].sort(compareNatural)

    const workbook = new ExcelJS.Workbook()

    for (const className of classNames) {
      const rows = byClass.get(className)!
      const hadirCount = rows.filter((r) => r.status === "Hadir").length
      const tidakHadirCount = rows.filter(
        (r) => r.status === "Tidak Hadir"
      ).length

      const sheetName =
        className.length > 31 ? className.slice(0, 31) : className
      const worksheet = workbook.addWorksheet(sheetName)

      worksheet.columns = [
        { header: "No", key: "no", width: 6 },
        { header: "NIS", key: "nis", width: 18 },
        { header: "Nama", key: "nama", width: 36 },
        { header: "Status", key: "status", width: 18 },
      ]

      rows.forEach((row, index) => {
        worksheet.addRow({
          no: index + 1,
          nis: row.nis || "-",
          nama: row.student_name,
          status: row.status || "Belum diabsen",
        })
      })

      worksheet.getRow(1).font = { bold: true }
      worksheet.getRow(1).alignment = { horizontal: "center" }

      rows.forEach((row, index) => {
        const statusCell = worksheet.getCell(`D${index + 2}`)
        if (row.status === "Hadir") {
          statusCell.font = { color: { argb: "FF107C10" }, bold: true }
        } else if (row.status === "Tidak Hadir") {
          statusCell.font = { color: { argb: "FFC00000" }, bold: true }
        } else {
          statusCell.font = { color: { argb: "FF9CA3AF" } }
        }
      })

      worksheet.addRow([])
      worksheet.addRow([
        `Hadir: ${hadirCount}`,
        null,
        null,
        `Tidak Hadir: ${tidakHadirCount}`,
      ])
    }

    const buffer = await workbook.xlsx.writeBuffer()

    return new Response(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="absensi-kegiatan-${activityId}.xlsx"; filename*=UTF-8''absensi-kegiatan-${activityId}.xlsx`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Error exporting activity attendance:", error)
    return NextResponse.json(
      { error: "Gagal mengekspor kehadiran kegiatan" },
      { status: 500 }
    )
  }
}
