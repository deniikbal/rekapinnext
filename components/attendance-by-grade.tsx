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
import { exportGradeAttendanceToExcel } from "@/lib/excel-utils"
import { cn } from "@/lib/utils"

const gradeOrder = ["X", "XI", "XII"] as const

const rankBadgeClassNames = [
  "bg-primary text-primary-foreground hover:bg-primary",
  "bg-accent text-accent-foreground hover:bg-accent",
  "bg-secondary text-secondary-foreground hover:bg-secondary",
]

type GradeAttendance = {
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

export function AttendanceByGrade() {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year] = useState(now.getFullYear())
  const [data, setData] = useState<GradeAttendance[]>([])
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
      await exportGradeAttendanceToExcel(data, month, year)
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
          `/api/attendance-by-grade?month=${month}&year=${year}`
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
            <CardTitle>Kehadiran Per Angkatan</CardTitle>
            <CardDescription>
              Ringkasan kehadiran kelas X, XI, dan XII per bulan.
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
            Belum ada data kehadiran bulan ini.
          </p>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Top 5 Kelas Terbaik */}
            <div className="rounded-sm border bg-card p-3 shadow-sm md:p-4">
              <p className="mb-3 text-sm font-bold">5 Kelas Terbaik</p>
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
                          <Badge className="rounded-full bg-primary/10 px-2 py-0.5 text-primary-foreground hover:bg-primary/10 dark:text-primary">
                            Kelas {grade.grade}
                          </Badge>
                          <span className="text-xs font-black text-muted-foreground tabular-nums">
                            {grade.classes.length} kelas
                          </span>
                        </div>
                        <p className="mt-3 text-2xl font-black tracking-tight text-primary tabular-nums md:text-3xl">
                          {grade.percentage.toFixed(2)}%
                        </p>
                        <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                          Rata-rata hadir
                        </p>
                      </div>
                      <ChevronDownIcon className="mt-1 size-5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                    </CollapsibleTrigger>

                    <Progress value={grade.percentage} className="mt-4 h-2.5" />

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
                                className="mt-2"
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
