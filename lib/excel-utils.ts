import type ExcelJS from "exceljs"
import { eachDayOfInterval, format, parseISO } from "date-fns"
import { saveAs } from "file-saver"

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
