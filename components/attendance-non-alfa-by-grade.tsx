"use client"

import { useEffect, useMemo, useState } from "react"
import { ChevronDownIcon, DownloadIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { NativeSelect } from "@/components/ui/native-select"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const gradeOrder = ["X", "XI", "XII"] as const

const rankBadgeClassNames = [
  "bg-primary text-primary-foreground hover:bg-primary",
  "bg-accent text-accent-foreground hover:bg-accent",
  "bg-secondary text-secondary-foreground hover:bg-secondary",
]

type NonAlfaGrade = {
  grade: string
  percentage: number
  classes: { name: string; percentage: number; alfa?: number }[]
}

const months = [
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

async function exportNonAlfaToExcel(
  data: NonAlfaGrade[],
  month: number,
  year: number
) {
  const { default: ExcelJSRuntime } = await import("exceljs")
  const { saveAs } = await import("file-saver")

  const workbook = new ExcelJSRuntime.Workbook()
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

  const worksheet = workbook.addWorksheet("Non-Alfa Per Angkatan")

  worksheet.mergeCells("A1:D1")
  const titleCell = worksheet.getCell("A1")
  titleCell.value = "REKAP NON-ALFA PER ANGKATAN"
  titleCell.font = { size: 14, bold: true }
  titleCell.alignment = { horizontal: "center" }

  worksheet.mergeCells("A2:D2")
  const periodeCell = worksheet.getCell("A2")
  periodeCell.value = `PERIODE : ${periodeLabel}`
  periodeCell.font = { bold: true }
  periodeCell.alignment = { horizontal: "center" }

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

  const top5 = sortedData
    .flatMap((item) => item.classes)
    .sort((a, b) => b.percentage - a.percentage)
    .slice(0, 5)

  worksheet.mergeCells("A4:D4")
  const top5HeaderCell = worksheet.getCell("A4")
  top5HeaderCell.value = "5 KELAS NON-ALFA TERBAIK"
  top5HeaderCell.font = { bold: true, size: 11 }
  top5HeaderCell.alignment = { horizontal: "left" }
  top5HeaderCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE2E8F0" },
  }

  const borderStyle = {
    top: { style: "thin" as const },
    bottom: { style: "thin" as const },
    left: { style: "thin" as const },
    right: { style: "thin" as const },
  }
  top5HeaderCell.border = borderStyle

  const top5ColHeaderRow = worksheet.getRow(5)
  ;["No", "Nama Kelas", "Persentase Non-Alfa"].forEach((header, colIndex) => {
    const cell = top5ColHeaderRow.getCell(colIndex + 1)
    cell.value = header
    cell.font = { bold: true }
    cell.alignment = { horizontal: "center" }
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    }
    cell.border = borderStyle
  })

  top5.forEach((cls, index) => {
    const row = worksheet.getRow(6 + index)
    ;[index + 1, cls.name, `${cls.percentage.toFixed(2)}%`].forEach(
      (val, colIndex) => {
        const cell = row.getCell(colIndex + 1)
        cell.value = val
        cell.alignment = { horizontal: colIndex === 0 ? "center" : "left" }
        cell.border = borderStyle
      }
    )
  })

  const afterTop5Spacer = 6 + top5.length
  worksheet.getRow(afterTop5Spacer).height = 10

  const gradeSummaryStart = afterTop5Spacer + 1
  const gradeSummaryHeaderRow = worksheet.getRow(gradeSummaryStart)
  ;["No", "Angkatan", "Rata-rata Non-Alfa"].forEach((header, colIndex) => {
    const cell = gradeSummaryHeaderRow.getCell(colIndex + 1)
    cell.value = header
    cell.font = { bold: true }
    cell.alignment = { horizontal: "center" }
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2E8F0" },
    }
    cell.border = borderStyle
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
      cell.border = borderStyle
    })
  })

  const afterGradeSummarySpacer = gradeSummaryStart + 1 + sortedData.length
  worksheet.getRow(afterGradeSummarySpacer).height = 10

  let currentRow = afterGradeSummarySpacer + 1

  for (const gradeItem of sortedData) {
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
    sectionCell.border = borderStyle
    currentRow++

    const classHeaderRow = worksheet.getRow(currentRow)
    const classHeaders = ["No", "Nama Kelas", "Persentase Non-Alfa"]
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
      cell.border = borderStyle
    })
    currentRow++

    if (gradeItem.classes.length === 0) {
      worksheet.mergeCells(currentRow, 1, currentRow, 3)
      const emptyCell = worksheet.getCell(currentRow, 1)
      emptyCell.value = "Tidak ada data"
      emptyCell.alignment = { horizontal: "center" }
      emptyCell.font = { italic: true, color: { argb: "FF94A3B8" } }
      emptyCell.border = borderStyle
      currentRow++
    } else {
      gradeItem.classes.forEach((cls, index) => {
        const row = worksheet.getRow(currentRow)
        const values = [index + 1, cls.name, `${cls.percentage.toFixed(2)}%`]
        values.forEach((val, colIndex) => {
          const cell = row.getCell(colIndex + 1)
          cell.value = val
          cell.alignment = { horizontal: colIndex === 0 ? "center" : "left" }
          cell.border = borderStyle
        })
        currentRow++
      })
    }

    currentRow++
  }

  worksheet.getColumn(1).width = 6
  worksheet.getColumn(2).width = 25
  worksheet.getColumn(3).width = 22

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
  saveAs(blob, `Non-Alfa_Per_Angkatan_${monthNames[month - 1]}_${year}.xlsx`)
}

export function AttendanceNonAlfaByGrade() {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year] = useState(now.getFullYear())
  const [data, setData] = useState<NonAlfaGrade[]>([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [openGrades, setOpenGrades] = useState<Record<string, boolean>>({
    X: false,
    XI: false,
    XII: false,
  })

  async function handleExport() {
    setExporting(true)
    try {
      await exportNonAlfaToExcel(data, month, year)
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      setLoading(true)
      try {
        const res = await fetch(
          `/api/attendance-non-alfa-by-grade?month=${month}&year=${year}`
        )
        const json = res.ok ? await res.json() : []
        if (!cancelled) setData(json)
      } catch {
        if (!cancelled) setData([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void Promise.resolve().then(loadData)

    return () => {
      cancelled = true
    }
  }, [month, year])

  const grades = useMemo(() => {
    return gradeOrder.map((grade) => {
      return (
        data.find((item) => item.grade.toUpperCase() === grade) ?? {
          grade,
          percentage: 0,
          classes: [],
        }
      )
    })
  }, [data])

  const top5Classes = useMemo(() => {
    return data
      .flatMap((item) => item.classes)
      .sort((a, b) => b.percentage - a.percentage)
      .slice(0, 5)
  }, [data])

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Non-Alfa Per Angkatan</CardTitle>
            <CardDescription>
              Persentase siswa non-alfa. Sakit &amp; izin dihitung hadir.
            </CardDescription>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <NativeSelect
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="flex-1 sm:w-auto"
            >
              {months.map((name, i) => (
                <option key={i} value={i + 1}>
                  {name}
                </option>
              ))}
            </NativeSelect>
            <Button
              variant="outline"
              size="icon"
              onClick={handleExport}
              disabled={loading || exporting || data.length === 0}
              title="Export ke Excel"
            >
              <DownloadIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {gradeOrder.map((grade) => (
              <div key={grade} className="rounded-sm border bg-card p-3">
                <Skeleton className="h-4 w-14" />
                <Skeleton className="mt-3 h-8 w-20" />
                <Skeleton className="mt-4 h-2 w-full" />
                <div className="mt-4 space-y-2">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : data.length === 0 ? (
          <p className="rounded-sm border border-dashed bg-muted/30 p-6 text-center text-sm text-muted-foreground">
            Belum ada data non-alfa bulan ini.
          </p>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Top 5 Kelas Non-Alfa Terbaik */}
            <div className="rounded-sm border bg-card p-3 shadow-sm md:p-4">
              <p className="mb-3 text-sm font-bold">5 Kelas Non-Alfa Terbaik</p>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {top5Classes.map((cls, index) => (
                  <div key={cls.name} className="rounded-sm bg-muted/40 p-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <Badge
                          variant="secondary"
                          className={cn(
                            "size-5 shrink-0 justify-center rounded-full p-0 text-[10px]",
                            rankBadgeClassNames[index] ??
                              "bg-muted text-muted-foreground hover:bg-muted"
                          )}
                        >
                          {index + 1}
                        </Badge>
                        <span className="truncate font-bold">{cls.name}</span>
                      </div>
                      <span className="shrink-0 font-black text-muted-foreground tabular-nums">
                        {cls.percentage.toFixed(2)}%
                      </span>
                    </div>
                    <Progress value={cls.percentage} className="mt-2" />
                  </div>
                ))}
              </div>
            </div>

            {/* Grid Per Angkatan */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {grades.map((grade) => {
                const isOpen = openGrades[grade.grade] ?? false

                return (
                  <Collapsible
                    key={grade.grade}
                    open={isOpen}
                    onOpenChange={(open) =>
                      setOpenGrades((current) => ({
                        ...current,
                        [grade.grade]: open,
                      }))
                    }
                    className="flex min-w-0 flex-col rounded-sm border bg-card p-4 shadow-sm md:p-5"
                  >
                    <CollapsibleTrigger className="group flex w-full items-start justify-between gap-2 text-left">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge className="rounded-full bg-destructive/10 px-2 py-0.5 text-destructive hover:bg-destructive/10 dark:text-destructive">
                            Kelas {grade.grade}
                          </Badge>
                          <span className="text-xs font-black text-muted-foreground tabular-nums">
                            {grade.classes.length} kelas
                          </span>
                        </div>
                        <p className="mt-3 text-2xl font-black tracking-tight text-destructive tabular-nums md:text-3xl">
                          {grade.percentage.toFixed(2)}%
                        </p>
                        <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                          Rata-rata non-alfa
                        </p>
                      </div>
                      <ChevronDownIcon className="mt-1 size-5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                    </CollapsibleTrigger>

                    <Progress
                      value={grade.percentage}
                      className="mt-4 h-2.5 [&>div]:bg-destructive"
                    />

                    <CollapsibleContent>
                      <div className="mt-4 flex flex-1 flex-col gap-2">
                        {grade.classes.length === 0 ? (
                          <p className="rounded-sm bg-muted/40 px-3 py-4 text-center text-xs font-medium text-muted-foreground">
                            Belum ada kelas
                          </p>
                        ) : (
                          grade.classes.map((cls, index) => (
                            <div
                              key={cls.name}
                              className="rounded-sm bg-muted/40 p-2"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <div className="flex min-w-0 items-center gap-2">
                                  <Badge
                                    variant="secondary"
                                    className={cn(
                                      "size-5 shrink-0 justify-center rounded-full p-0 text-[10px]",
                                      rankBadgeClassNames[index] ??
                                        "bg-muted text-muted-foreground hover:bg-muted"
                                    )}
                                  >
                                    {index + 1}
                                  </Badge>
                                  <span className="truncate font-bold">
                                    {cls.name}
                                  </span>
                                </div>
                                <span className="shrink-0 font-black text-muted-foreground tabular-nums">
                                  {cls.percentage.toFixed(2)}%
                                </span>
                              </div>
                              <Progress
                                value={cls.percentage}
                                className="mt-2 [&>div]:bg-destructive"
                              />
                            </div>
                          ))
                        )}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                )
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
