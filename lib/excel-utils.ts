import type ExcelJS from "exceljs"
import { eachDayOfInterval, format, parseISO } from "date-fns"
import { saveAs } from "file-saver"

export interface GradeAttendanceExport {
  grade: string
  percentage: number
  classes: { name: string; percentage: number }[]
}

export interface AttendanceRecord {
  id: string
  name: string
  nis: string | null
  classroom_id: string | null
  classroom: string | null
  daily: Record<string, string>
  hadir: number
  sakit: number
  izin: number
  alfa: number
}

interface ExportOptions {
  startDate: string
  endDate: string
  dateRangeDisplay: string
  classroomName: string
}

function getSafeSheetName(value: string) {
  return value.replace(/[\\/?*[\]]/g, "").slice(0, 31) || "Tanpa Kelas"
}

function getSafeFilename(value: string) {
  return value.replace(/\s/g, "_").replace(/[^\w.-]/g, "_")
}

export const exportAttendanceToExcel = async (
  data: AttendanceRecord[],
  options: ExportOptions
) => {
  const { default: ExcelJSRuntime } = await import("exceljs")
  const workbook = new ExcelJSRuntime.Workbook()
  workbook.creator = "SIGAP"
  workbook.lastModifiedBy = "SIGAP"
  workbook.created = new Date()
  workbook.modified = new Date()

  const classGroups = data.reduce<Record<string, AttendanceRecord[]>>(
    (acc, item) => {
      const className = item.classroom || "Tanpa Kelas"
      acc[className] ??= []
      acc[className].push(item)
      return acc
    },
    {}
  )

  Object.entries(classGroups)
    .sort(([nameA], [nameB]) =>
      nameA.localeCompare(nameB, undefined, {
        numeric: true,
        sensitivity: "base",
      })
    )
    .forEach(([className, students]) => {
      const worksheet = workbook.addWorksheet(getSafeSheetName(className))

      const daysInRange = eachDayOfInterval({
        start: parseISO(options.startDate),
        end: parseISO(options.endDate),
      })
      const numDays = daysInRange.length

      const lastDateColIndex = 3 + numDays
      const summaryStartColIndex = lastDateColIndex + 1
      const totalCols = lastDateColIndex + 4

      worksheet.mergeCells(1, 1, 1, totalCols)
      const titleCell = worksheet.getCell(1, 1)
      titleCell.value = "LAPORAN KEHADIRAN SISWA"
      titleCell.font = { size: 16, bold: true }
      titleCell.alignment = { horizontal: "center" }

      worksheet.mergeCells(3, 1, 3, 2)
      worksheet.getCell(3, 1).value = `KELAS : ${className}`
      worksheet.mergeCells(4, 1, 4, 3)
      worksheet.getCell(4, 1).value = `PERIODE : ${options.dateRangeDisplay}`

      const headerStyle: Partial<ExcelJS.Style> = {
        font: { bold: true, color: { argb: "FFFFFFFF" } },
        fill: {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF0284C7" },
        } as ExcelJS.Fill,
        alignment: {
          horizontal: "center",
          vertical: "middle",
        } as ExcelJS.Alignment,
        border: {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" },
        } as ExcelJS.Borders,
      }

      worksheet.mergeCells(7, 1, 8, 1)
      worksheet.getCell(7, 1).value = "NO"
      worksheet.mergeCells(7, 2, 8, 2)
      worksheet.getCell(7, 2).value = "NAMA SISWA"
      worksheet.mergeCells(7, 3, 8, 3)
      worksheet.getCell(7, 3).value = "NIS"

      worksheet.mergeCells(7, 4, 7, lastDateColIndex)
      worksheet.getCell(7, 4).value = "TANGGAL"

      daysInRange.forEach((day, idx) => {
        const cell = worksheet.getCell(8, 4 + idx)
        cell.value = format(day, "dd/MM")
      })

      worksheet.mergeCells(7, summaryStartColIndex, 7, totalCols)
      worksheet.getCell(7, summaryStartColIndex).value = "STATUS KEHADIRAN"

      worksheet.getCell(8, summaryStartColIndex).value = "H"
      worksheet.getCell(8, summaryStartColIndex + 1).value = "S"
      worksheet.getCell(8, summaryStartColIndex + 2).value = "I"
      worksheet.getCell(8, summaryStartColIndex + 3).value = "A"

      for (let rowIndex = 7; rowIndex <= 8; rowIndex++) {
        for (let colIndex = 1; colIndex <= totalCols; colIndex++) {
          worksheet.getCell(rowIndex, colIndex).style = headerStyle
        }
      }

      students.forEach((student, index) => {
        const rowIndex = 9 + index
        const rowValues: Array<string | number> = [
          index + 1,
          student.name,
          student.nis || "-",
        ]

        daysInRange.forEach((day) => {
          const dateKey = format(day, "yyyy-MM-dd")
          const status = student.daily?.[dateKey]
          if (!status) {
            rowValues.push("-")
          } else {
            const statusMap: Record<string, string> = {
              hadir: "H",
              sakit: "S",
              izin: "I",
              alfa: "A",
            }
            rowValues.push(statusMap[status] || status)
          }
        })

        rowValues.push(student.hadir, student.sakit, student.izin, student.alfa)

        const row = worksheet.getRow(rowIndex)
        row.values = rowValues

        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
          }
          if (colNumber !== 2) {
            cell.alignment = { horizontal: "center" }
          }

          if (cell.value === "A") {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFEF4444" },
            }
            cell.font = {
              bold: true,
              color: { argb: "FFFFFFFF" },
            }
          }
        })
      })

      worksheet.getColumn(1).width = 5
      worksheet.getColumn(2).width = 35
      worksheet.getColumn(3).width = 15

      for (let index = 4; index <= lastDateColIndex; index++) {
        worksheet.getColumn(index).width = 4
      }

      for (let index = summaryStartColIndex; index <= totalCols; index++) {
        worksheet.getColumn(index).width = 5
      }
    })

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
  saveAs(
    blob,
    `Laporan_Absensi_${getSafeFilename(options.dateRangeDisplay)}.xlsx`
  )
}

export const exportGradeAttendanceToExcel = async (
  data: GradeAttendanceExport[],
  month: number,
  year: number
) => {
  const { default: ExcelJSRuntime } = await import("exceljs")
  const workbook = new ExcelJSRuntime.Workbook()
  workbook.creator = "SIGAP"
  workbook.lastModifiedBy = "SIGAP"
  workbook.created = new Date()
  workbook.modified = new Date()

  const monthNames = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ]
  const periodeLabel = `${monthNames[month - 1]} ${year}`

  const worksheet = workbook.addWorksheet("Kehadiran Per Angkatan")

  // Title
  worksheet.mergeCells("A1:D1")
  const titleCell = worksheet.getCell("A1")
  titleCell.value = "REKAP KEHADIRAN PER ANGKATAN"
  titleCell.font = { size: 14, bold: true }
  titleCell.alignment = { horizontal: "center" }

  // Period
  worksheet.mergeCells("A2:D2")
  const periodeCell = worksheet.getCell("A2")
  periodeCell.value = `PERIODE : ${periodeLabel}`
  periodeCell.font = { bold: true }
  periodeCell.alignment = { horizontal: "center" }

  // Spacer row
  worksheet.getRow(3).height = 6

  const gradeOrder = ["X", "XI", "XII"]
  const sortedData = gradeOrder.map(
    (g) =>
      data.find((d) => d.grade.toUpperCase() === g) ?? {
        grade: g,
        percentage: 0,
        classes: [],
      }
  )

  // --- Top 5 Kelas Terbaik ---
  const top5 = sortedData
    .flatMap((item) => item.classes)
    .sort((a, b) => b.percentage - a.percentage)
    .slice(0, 5)

  worksheet.mergeCells("A4:D4")
  const top5HeaderCell = worksheet.getCell("A4")
  top5HeaderCell.value = "5 KELAS TERBAIK"
  top5HeaderCell.font = { bold: true, size: 11 }
  top5HeaderCell.alignment = { horizontal: "left" }
  top5HeaderCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE2E8F0" },
  }
  top5HeaderCell.border = {
    top: { style: "thin" },
    bottom: { style: "thin" },
    left: { style: "thin" },
    right: { style: "thin" },
  }

  const top5ColHeaderRow = worksheet.getRow(5)
  ;["No", "Nama Kelas", "Persentase Kehadiran"].forEach((header, colIndex) => {
    const cell = top5ColHeaderRow.getCell(colIndex + 1)
    cell.value = header
    cell.font = { bold: true }
    cell.alignment = { horizontal: "center" }
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    }
    cell.border = {
      top: { style: "thin" },
      bottom: { style: "thin" },
      left: { style: "thin" },
      right: { style: "thin" },
    }
  })

  top5.forEach((cls, index) => {
    const row = worksheet.getRow(6 + index)
    ;[index + 1, cls.name, `${cls.percentage.toFixed(2)}%`].forEach(
      (val, colIndex) => {
        const cell = row.getCell(colIndex + 1)
        cell.value = val
        cell.alignment = { horizontal: colIndex === 0 ? "center" : "left" }
        cell.border = {
          top: { style: "thin" },
          bottom: { style: "thin" },
          left: { style: "thin" },
          right: { style: "thin" },
        }
      }
    )
  })

  // Spacer row setelah top 5
  // top5 rows: 6..(6+top5.length-1), spacer: 6+top5.length
  const afterTop5Spacer = 6 + top5.length
  worksheet.getRow(afterTop5Spacer).height = 10

  // --- Grade summary table ---
  const gradeSummaryStart = afterTop5Spacer + 1
  const gradeSummaryHeaderRow = worksheet.getRow(gradeSummaryStart)
  ;["No", "Angkatan", "Rata-rata Kehadiran"].forEach((header, colIndex) => {
    const cell = gradeSummaryHeaderRow.getCell(colIndex + 1)
    cell.value = header
    cell.font = { bold: true }
    cell.alignment = { horizontal: "center" }
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2E8F0" },
    }
    cell.border = {
      top: { style: "thin" },
      bottom: { style: "thin" },
      left: { style: "thin" },
      right: { style: "thin" },
    }
  })

  sortedData.forEach((item, rowIndex) => {
    const row = worksheet.getRow(gradeSummaryStart + 1 + rowIndex)
    ;[
      rowIndex + 1,
      `Kelas ${item.grade}`,
      `${item.percentage.toFixed(2)}%`,
    ].forEach((val, colIndex) => {
      const cell = row.getCell(colIndex + 1)
      cell.value = val
      cell.alignment = { horizontal: colIndex === 0 ? "center" : "left" }
      cell.border = {
        top: { style: "thin" },
        bottom: { style: "thin" },
        left: { style: "thin" },
        right: { style: "thin" },
      }
    })
  })

  // Spacer row setelah grade summary
  const afterGradeSummarySpacer = gradeSummaryStart + 1 + sortedData.length
  worksheet.getRow(afterGradeSummarySpacer).height = 10

  // --- Breakdown per kelas ---
  let currentRow = afterGradeSummarySpacer + 1

  for (const gradeItem of sortedData) {
    // Section header angkatan
    worksheet.mergeCells(currentRow, 1, currentRow, 3)
    const sectionCell = worksheet.getCell(currentRow, 1)
    sectionCell.value = `Kelas ${gradeItem.grade}`
    sectionCell.font = { bold: true, size: 11 }
    sectionCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2E8F0" },
    }
    sectionCell.alignment = { horizontal: "left" }
    sectionCell.border = {
      top: { style: "thin" },
      bottom: { style: "thin" },
      left: { style: "thin" },
      right: { style: "thin" },
    }
    currentRow++

    // Column headers
    const classHeaderRow = worksheet.getRow(currentRow)
    const classHeaders = ["No", "Nama Kelas", "Persentase Kehadiran"]
    classHeaders.forEach((header, colIndex) => {
      const cell = classHeaderRow.getCell(colIndex + 1)
      cell.value = header
      cell.font = { bold: true }
      cell.alignment = { horizontal: "center" }
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F5F9" },
      }
      cell.border = {
        top: { style: "thin" },
        bottom: { style: "thin" },
        left: { style: "thin" },
        right: { style: "thin" },
      }
    })
    currentRow++

    if (gradeItem.classes.length === 0) {
      worksheet.mergeCells(currentRow, 1, currentRow, 3)
      const emptyCell = worksheet.getCell(currentRow, 1)
      emptyCell.value = "Tidak ada data"
      emptyCell.alignment = { horizontal: "center" }
      emptyCell.font = { italic: true, color: { argb: "FF94A3B8" } }
      emptyCell.border = {
        top: { style: "thin" },
        bottom: { style: "thin" },
        left: { style: "thin" },
        right: { style: "thin" },
      }
      currentRow++
    } else {
      gradeItem.classes.forEach((cls, index) => {
        const row = worksheet.getRow(currentRow)
        const values = [index + 1, cls.name, `${cls.percentage.toFixed(2)}%`]
        values.forEach((val, colIndex) => {
          const cell = row.getCell(colIndex + 1)
          cell.value = val
          cell.alignment = { horizontal: colIndex === 0 ? "center" : "left" }
          cell.border = {
            top: { style: "thin" },
            bottom: { style: "thin" },
            left: { style: "thin" },
            right: { style: "thin" },
          }
        })
        currentRow++
      })
    }

    // Spacer between grades
    currentRow++
  }

  // Column widths
  worksheet.getColumn(1).width = 6
  worksheet.getColumn(2).width = 25
  worksheet.getColumn(3).width = 22

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
  saveAs(blob, `Kehadiran_Per_Angkatan_${monthNames[month - 1]}_${year}.xlsx`)
}

export interface SkorsingExportRow {
  nama_siswa: string
  kelas: string | null
  nis: string | null
  gender: string | null
  tanggal_mulai: string
  tanggal_selesai: string
  jumlah_hari: number
  jumlah_poin: number
  status: string
  alasan: string
}

interface SkorsingExportOptions {
  dateFrom: string
  dateTo: string
  classroomName: string
}

function displayGender(gender: string | null) {
  if (gender === "L") return "Laki-laki"
  if (gender === "P") return "Perempuan"
  return "-"
}

export const exportSkorsingToExcel = async (
  data: SkorsingExportRow[],
  options: SkorsingExportOptions
) => {
  const { default: ExcelJSRuntime } = await import("exceljs")
  const workbook = new ExcelJSRuntime.Workbook()
  workbook.creator = "Rekapin"
  workbook.lastModifiedBy = "Rekapin"
  workbook.created = new Date()
  workbook.modified = new Date()

  const periodeLabel =
    options.dateFrom && options.dateTo
      ? `${format(parseISO(options.dateFrom), "dd/MM/yyyy")} s/d ${format(parseISO(options.dateTo), "dd/MM/yyyy")}`
      : options.dateFrom
        ? `Mulai ${format(parseISO(options.dateFrom), "dd/MM/yyyy")}`
        : options.dateTo
          ? `Sampai ${format(parseISO(options.dateTo), "dd/MM/yyyy")}`
          : "Semua periode"

  const filenamePeriod = options.dateFrom || options.dateTo || "Semua_Periode"
  const worksheet = workbook.addWorksheet("Laporan Skorsing")
  const totalColumns = 11

  worksheet.mergeCells(1, 1, 1, totalColumns)
  const titleCell = worksheet.getCell(1, 1)
  titleCell.value = "LAPORAN SKORSING SISWA"
  titleCell.font = { size: 16, bold: true }
  titleCell.alignment = { horizontal: "center" }

  worksheet.mergeCells(2, 1, 2, totalColumns)
  const periodeCell = worksheet.getCell(2, 1)
  periodeCell.value = `PERIODE : ${periodeLabel}   |   KELAS : ${options.classroomName}`
  periodeCell.font = { bold: true }
  periodeCell.alignment = { horizontal: "center" }

  worksheet.getRow(3).height = 6

  const headers = [
    "NO",
    "NAMA LENGKAP",
    "KELAS",
    "NIS",
    "JENIS KELAMIN",
    "DARI TANGGAL",
    "SAMPAI TANGGAL",
    "JUMLAH HARI",
    "JUMLAH POIN",
    "STATUS",
    "ALASAN SKORSING",
  ]

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin" },
    left: { style: "thin" },
    bottom: { style: "thin" },
    right: { style: "thin" },
  }

  const headerRow = worksheet.getRow(4)
  headers.forEach((header, index) => {
    const cell = headerRow.getCell(index + 1)
    cell.value = header
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } }
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" },
    } as ExcelJS.Fill
    cell.alignment = { horizontal: "center", vertical: "middle" }
    cell.border = thinBorder
  })

  data.forEach((item, index) => {
    const rowIndex = 5 + index
    const row = worksheet.getRow(rowIndex)
    const values: Array<string | number> = [
      index + 1,
      item.nama_siswa,
      item.kelas || "-",
      item.nis || "-",
      displayGender(item.gender),
      format(parseISO(item.tanggal_mulai), "dd/MM/yyyy"),
      format(parseISO(item.tanggal_selesai), "dd/MM/yyyy"),
      item.jumlah_hari,
      item.jumlah_poin,
      item.status,
      item.alasan || "-",
    ]

    values.forEach((value, colIndex) => {
      const cell = row.getCell(colIndex + 1)
      cell.value = value
      cell.border = thinBorder
      cell.alignment = {
        horizontal: colIndex === 1 || colIndex === 10 ? "left" : "center",
        vertical: "middle",
        wrapText: colIndex === 10,
      }
    })
  })

  worksheet.getColumn(1).width = 5
  worksheet.getColumn(2).width = 35
  worksheet.getColumn(3).width = 14
  worksheet.getColumn(4).width = 15
  worksheet.getColumn(5).width = 15
  worksheet.getColumn(6).width = 15
  worksheet.getColumn(7).width = 16
  worksheet.getColumn(8).width = 13
  worksheet.getColumn(9).width = 13
  worksheet.getColumn(10).width = 15
  worksheet.getColumn(11).width = 50
  worksheet.views = [{ state: "frozen", ySplit: 4 }]

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
  saveAs(blob, `Laporan_Skorsing_${getSafeFilename(filenamePeriod)}.xlsx`)
}
