import { NextRequest, NextResponse } from "next/server"

import { pool } from "@/lib/server/db"
import { requireAdmin } from "@/lib/server/activity-log"
import {
  generateAndSendAllClassesReport,
  generateAndSendClassReport,
  getClassroomMonthlyReport,
  getMonthRangeJakarta,
  renderMonthlyReportPdf,
} from "@/lib/server/monthly-report"

/**
 * API admin untuk preview + kirim laporan bulanan.
 * Action:
 *   - preview: return JSON rekap (tidak kirim WA). Pakai untuk cek data sebelum kirim.
 *   - download: return PDF binary untuk download manual.
 *   - send: generate PDF + kirim ke WA wali kelas.
 * Query params:
 *   - classroom_id: required
 *   - month: 1-12
 *   - year: 4-digit
 *   - action: "preview" | "download" | "send" (default "preview")
 */
export async function GET(request: NextRequest) {
  const admin = await requireAdmin(pool, request)
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const url = new URL(request.url)
  const classroomParam = url.searchParams.get("classroom_id")
  const actionParam = (url.searchParams.get("action") || "preview") as
    | "preview"
    | "download"
    | "send"
  // classroom_id=all hanya untuk action=send (kirim ke semua wali kelas).
  const isSendAll = actionParam === "send" && classroomParam === "all"
  const classroomId = Number(classroomParam)

  if (!isSendAll && (!classroomId || Number.isNaN(classroomId))) {
    return NextResponse.json(
      { error: "classroom_id wajib diisi" },
      { status: 400 },
    )
  }

  const todayJakarta = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
  const tjYear = Number(todayJakarta.slice(0, 4))
  const tjMonth = Number(todayJakarta.slice(5, 7))
  const defaultYear = tjMonth === 1 ? tjYear - 1 : tjYear
  const defaultMonth = tjMonth === 1 ? 12 : tjMonth - 1
  const year = Number(url.searchParams.get("year")) || defaultYear
  const month = Number(url.searchParams.get("month")) || defaultMonth

  if (month < 1 || month > 12 || year < 2020 || year > 2100) {
    return NextResponse.json(
      { error: "Parameter month/year tidak valid" },
      { status: 400 },
    )
  }

  const range = getMonthRangeJakarta(year, month)
  const ctx = {
    year,
    month,
    periodLabel: range.label,
    startDate: range.start,
    endDate: range.end,
  }

  if (actionParam === "send") {
    if (isSendAll) {
      // Kirim ke semua kelas (36+ WA real). Count confirm di sisi UI.
      const result = await generateAndSendAllClassesReport(ctx)
      return NextResponse.json({
        success: true,
        send_all: true,
        period: ctx.periodLabel,
        total: result.total,
        sent: result.sent,
        skipped: result.skipped,
        errors: result.errors,
      })
    }
    const result = await generateAndSendClassReport(classroomId, ctx)
    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.reason ?? "Gagal kirim",
          sentTo: result.sentTo,
          fileName: result.fileName,
        },
        { status: 422 },
      )
    }
    return NextResponse.json({
      success: true,
      sentTo: result.sentTo,
      fileName: result.fileName,
      period: ctx.periodLabel,
    })
  }

  if (actionParam === "download") {
    const report = await getClassroomMonthlyReport(classroomId, ctx)
    if (!report) {
      return NextResponse.json({ error: "Kelas tidak ditemukan" }, { status: 404 })
    }
    if (report.rows.length === 0) {
      return NextResponse.json(
        { error: "Kelas tidak memiliki siswa aktif" },
        { status: 422 },
      )
    }
    const pdf = renderMonthlyReportPdf(report, ctx)
    const fileName = `Rekap-Kehadiran-${report.classroomName.replace(/\s+/g, "_")}-${ctx.startDate}.pdf`
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Content-Length": String(pdf.length),
        "Cache-Control": "no-store",
      },
    })
  }

  // action === "preview" (default)
  const report = await getClassroomMonthlyReport(classroomId, ctx)
  if (!report) {
    return NextResponse.json({ error: "Kelas tidak ditemukan" }, { status: 404 })
  }
  return NextResponse.json({
    period: ctx.periodLabel,
    range: { start: ctx.startDate, end: ctx.endDate },
    classroom: {
      id: report.classroomId,
      name: report.classroomName,
      wali: report.waliName,
      wa: report.waliWa,
    },
    summary: {
      total_siswa: report.rows.length,
      total_hadir: report.totalHadir,
      total_sakit: report.totalSakit,
      total_izin: report.totalIzin,
      total_alfa: report.totalAlfa,
    },
    rows: report.rows,
  })
}
