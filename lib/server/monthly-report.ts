import { jsPDF } from "jspdf"

import { pool } from "@/lib/server/db"
import { sendWhatsAppFile } from "@/lib/server/whatsapp"

export interface MonthlyReportRow {
  studentId: number
  nis: string
  name: string
  hadir: number
  sakit: number
  izin: number
  alfa: number
}

export interface MonthlyReportClass {
  classroomId: number
  classroomName: string
  waliName: string | null
  waliWa: string | null
  rows: MonthlyReportRow[]
  totalHadir: number
  totalSakit: number
  totalIzin: number
  totalAlfa: number
}

export interface MonthlyReportContext {
  year: number
  month: number // 1-12
  periodLabel: string // "Agustus 2026"
  startDate: string // "2026-08-01"
  endDate: string // "2026-08-31"
}

// Ambil tanggal mulai/akhir bulan dalam zona Asia/Jakarta.
// `month` 1-12, `year` numeric.
export function getMonthRangeJakarta(year: number, month: number): { start: string; end: string; label: string } {
  const start = `${year}-${String(month).padStart(2, "0")}-01`
  // hari terakhir bulan: day 0 dari bulan berikutnya = hari terakhir bulan ini
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const end = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`
  const label = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${start}T00:00:00+07:00`))
  return { start, end, label }
}

// Rekap per kelas: HADIR/SAKIT/IZIN/ALFA per siswa untuk 1 kelas + 1 bulan.
// Zone-aware: pakai index Jakarta yang sudah ada (idx_attendance_jakarta_date_active).
export async function getClassroomMonthlyReport(
  classroomId: number,
  ctx: MonthlyReportContext,
): Promise<MonthlyReportClass | null> {
  const classResult = await pool.query<{
    id: number
    name: string
    wali: string | null
    wa: string | null
  }>(
    `
    SELECT
      c.id,
      c.name,
      t.nama AS wali,
      c.wa_group_id AS wa
    FROM classrooms c
    LEFT JOIN teachers t ON t.id = c.teacher_id
    WHERE c.id = $1 AND c.deleted_at IS NULL
    `,
    [classroomId],
  )
  const kelas = classResult.rows[0]
  if (!kelas) return null

  const rowsResult = await pool.query<{
    student_id: string
    nis: string
    name: string
    hadir: number
    sakit: number
    izin: number
    alfa: number
  }>(
    `
    SELECT
      s.id AS student_id,
      s.nis,
      s.name,
      COUNT(a.id) FILTER (WHERE lower(a.status) = 'hadir')::int AS hadir,
      COUNT(a.id) FILTER (WHERE lower(a.status) = 'sakit')::int AS sakit,
      COUNT(a.id) FILTER (WHERE lower(a.status) = 'izin')::int AS izin,
      COUNT(a.id) FILTER (WHERE lower(a.status) = 'alfa')::int AS alfa
    FROM students s
    LEFT JOIN attendance a
      ON a.student_id = s.id
      AND a.deleted_at IS NULL
      AND (a.date + interval '7 hours')::date BETWEEN $2::date AND $3::date
    WHERE s.classroom_id = $1
      AND s.deleted_at IS NULL
      AND (s.status = 'aktif' OR s.status IS NULL)
    GROUP BY s.id, s.nis, s.name
    ORDER BY s.name ASC
    `,
    [classroomId, ctx.startDate, ctx.endDate],
  )

  const rows: MonthlyReportRow[] = rowsResult.rows.map((r) => ({
    studentId: Number(r.student_id),
    nis: r.nis ?? "",
    name: r.name,
    hadir: Number(r.hadir) || 0,
    sakit: Number(r.sakit) || 0,
    izin: Number(r.izin) || 0,
    alfa: Number(r.alfa) || 0,
  }))

  const totalHadir = rows.reduce((a, b) => a + b.hadir, 0)
  const totalSakit = rows.reduce((a, b) => a + b.sakit, 0)
  const totalIzin = rows.reduce((a, b) => a + b.izin, 0)
  const totalAlfa = rows.reduce((a, b) => a + b.alfa, 0)

  return {
    classroomId: kelas.id,
    classroomName: kelas.name,
    waliName: kelas.wali,
    waliWa: kelas.wa,
    rows,
    totalHadir,
    totalSakit,
    totalIzin,
    totalAlfa,
  }
}

// Render PDF rekap 1 kelas. Tabel format: No | Nama | NIS | Hadir | Sakit | Izin | Alfa.
// jsPDF manual layout (tanpa autotable): control ukuran font, padding, page break.
export function renderMonthlyReportPdf(report: MonthlyReportClass, ctx: MonthlyReportContext): Buffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 15
  const marginTop = 18
  const marginBottom = 18
  const lineHeight = 6
  const rowHeight = 7

  // Layout tabel: 7 kolom
  // | No (10) | Nama (75) | NIS (25) | Hadir (15) | Sakit (15) | Izin (15) | Alfa (15) | = 170mm
  const colWidths = [10, 70, 22, 15, 15, 15, 15]
  const colX = [marginX]
  for (let i = 1; i < colWidths.length; i++) {
    colX.push(colX[i - 1] + colWidths[i - 1])
  }
  const tableWidth = colWidths.reduce((a, b) => a + b, 0)

  let y = marginTop

  // === Kop surat ===
  doc.setFont("helvetica", "bold")
  doc.setFontSize(14)
  doc.text("SMAN 1 BANTARUJEG", pageWidth / 2, y, { align: "center" })
  y += lineHeight
  doc.setFontSize(10)
  doc.setFont("helvetica", "normal")
  doc.text("Laporan Rekapitulasi Kehadiran Bulanan", pageWidth / 2, y, { align: "center" })
  y += lineHeight + 2

  // === Info kelas ===
  doc.setFontSize(10)
  const waliLabel = report.waliName ?? "(belum ada wali kelas)"
  const infoLines = [
    `Kelas      : ${report.classroomName}`,
    `Wali Kelas : ${waliLabel}`,
    `Periode    : ${ctx.periodLabel}`,
    `Jumlah Siswa: ${report.rows.length} siswa`,
  ]
  for (const line of infoLines) {
    doc.text(line, marginX, y)
    y += lineHeight
  }
  y += 3

  // === Header tabel ===
  const drawTableHeader = (currentY: number) => {
    doc.setFillColor(241, 245, 249) // slate-100
    doc.rect(marginX, currentY, tableWidth, rowHeight, "F")
    doc.setFont("helvetica", "bold")
    doc.setFontSize(9)
    doc.setTextColor(15, 23, 42) // slate-900
    const headers = ["No", "Nama", "NIS", "Hadir", "Sakit", "Izin", "Alfa"]
    headers.forEach((h, i) => {
      const isNumber = i >= 3
      doc.text(h, colX[i] + (isNumber ? colWidths[i] - 2 : 2), currentY + rowHeight - 2, {
        align: isNumber ? "right" : "left",
      })
    })
    doc.setDrawColor(203, 213, 225) // slate-300
    doc.setLineWidth(0.2)
    doc.line(marginX, currentY + rowHeight, marginX + tableWidth, currentY + rowHeight)
    return currentY + rowHeight
  }

  y = drawTableHeader(y)

  // === Body tabel ===
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.setTextColor(15, 23, 42)
  let no = 1
  for (const row of report.rows) {
    // Page break kalau tidak muat
    if (y + rowHeight > pageHeight - marginBottom) {
      doc.addPage()
      y = marginTop
      y = drawTableHeader(y)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(9)
      doc.setTextColor(15, 23, 42)
    }
    // Zebra stripe
    if (no % 2 === 0) {
      doc.setFillColor(248, 250, 252) // slate-50
      doc.rect(marginX, y, tableWidth, rowHeight, "F")
    }
    const values = [
      String(no),
      row.name,
      row.nis || "-",
      String(row.hadir),
      String(row.sakit),
      String(row.izin),
      String(row.alfa),
    ]
    values.forEach((v, i) => {
      const isNumber = i >= 3
      const text = doc.splitTextToSize(v, colWidths[i] - 4)[0] ?? ""
      doc.text(String(text), colX[i] + (isNumber ? colWidths[i] - 2 : 2), y + rowHeight - 2, {
        align: isNumber ? "right" : "left",
      })
    })
    doc.setDrawColor(226, 232, 240) // slate-200
    doc.setLineWidth(0.1)
    doc.line(marginX, y + rowHeight, marginX + tableWidth, y + rowHeight)
    y += rowHeight
    no++
  }

  // === Footer total ===
  if (y + rowHeight > pageHeight - marginBottom) {
    doc.addPage()
    y = marginTop
  }
  doc.setFillColor(241, 245, 249)
  doc.rect(marginX, y, tableWidth, rowHeight, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  const totals = ["", "TOTAL", "", String(report.totalHadir), String(report.totalSakit), String(report.totalIzin), String(report.totalAlfa)]
  totals.forEach((v, i) => {
    if (!v) return
    const isNumber = i >= 3
    doc.text(v, colX[i] + (isNumber ? colWidths[i] - 2 : 2), y + rowHeight - 2, {
      align: isNumber ? "right" : "left",
    })
  })
  y += rowHeight + 4

  // === Footer tanda tangan ===
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.setTextColor(71, 85, 105) // slate-600
  const footer = [
    `Generated otomatis oleh sistem Rekapin pada ${new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date())} WIB`,
    `Rekap mencakup absensi tanggal ${ctx.startDate} sampai ${ctx.endDate}.`,
  ]
  for (const line of footer) {
    if (y + lineHeight > pageHeight - marginBottom) {
      doc.addPage()
      y = marginTop
    }
    doc.text(line, marginX, y)
    y += lineHeight
  }

  // Page numbers
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8)
    doc.setTextColor(148, 163, 184) // slate-400
    doc.text(`Halaman ${p}/${totalPages}`, pageWidth - marginX, pageHeight - 8, { align: "right" })
  }

  const arrayBuffer = doc.output("arraybuffer") as ArrayBuffer
  return Buffer.from(arrayBuffer)
}

// Generate + kirim laporan 1 kelas ke WA wali kelas.
// Return: { ok, sentTo, fileName, error? }
export async function generateAndSendClassReport(
  classroomId: number,
  ctx: MonthlyReportContext,
): Promise<{ ok: boolean; sentTo: string | null; fileName: string; reason?: string }> {
  const report = await getClassroomMonthlyReport(classroomId, ctx)
  if (!report) {
    return { ok: false, sentTo: null, fileName: "", reason: "Kelas tidak ditemukan" }
  }
  if (report.rows.length === 0) {
    return { ok: false, sentTo: null, fileName: "", reason: "Kelas tidak memiliki siswa aktif" }
  }
  if (!report.waliWa) {
    return { ok: false, sentTo: null, fileName: "", reason: "Wali kelas belum punya nomor WhatsApp" }
  }
  const pdfBuffer = renderMonthlyReportPdf(report, ctx)
  const fileName = `Rekap-Kehadiran-${report.classroomName.replace(/\s+/g, "_")}-${ctx.startDate}.pdf`
  try {
    const caption = `Laporan Rekapitulasi Kehadiran Bulanan\nKelas: ${report.classroomName}\nWali Kelas: ${report.waliName ?? "-"}\nPeriode: ${ctx.periodLabel}\nJumlah siswa: ${report.rows.length}`
    await sendWhatsAppFile(pdfBuffer, fileName, report.waliWa, caption)
    return { ok: true, sentTo: report.waliWa, fileName }
  } catch (e) {
    const reason = e instanceof Error ? e.message : "Gagal kirim WA"
    return { ok: false, sentTo: report.waliWa, fileName, reason }
  }
}

// Trigger untuk semua kelas. Skip kelas tanpa wali / tanpa WA / tanpa siswa.
export async function generateAndSendAllClassesReport(
  ctx: MonthlyReportContext,
): Promise<{ total: number; sent: number; skipped: { classroom: string; reason: string }[]; errors: { classroom: string; reason: string }[] }> {
  const allClasses = await pool.query<{ id: number; name: string }>(
    `SELECT id, name FROM classrooms WHERE deleted_at IS NULL ORDER BY name ASC`,
  )
  const skipped: { classroom: string; reason: string }[] = []
  const errors: { classroom: string; reason: string }[] = []
  let sent = 0
  for (const cls of allClasses.rows) {
    const result = await generateAndSendClassReport(cls.id, ctx)
    if (result.ok) {
      sent++
    } else if (result.reason && (result.reason.includes("tidak ditemukan") || result.reason.includes("tidak memiliki siswa") || result.reason.includes("belum punya nomor"))) {
      skipped.push({ classroom: cls.name, reason: result.reason })
    } else {
      errors.push({ classroom: cls.name, reason: result.reason ?? "Unknown" })
    }
  }
  return { total: allClasses.rows.length, sent, skipped, errors }
}
